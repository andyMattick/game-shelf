/* Chicken Math: the screen. The lot fills it: every coop, run, fence and bird where you put it. Tap a bird to meet
 * her, an empty square to build. Reads the engine's state (CM), sends the player's taps as actions, runs the rival
 * farms (CMBot) a line at a time, and plays the night on the lot: predators walk in from their side, fences and
 * locks hold or they don't, and the morning tells you who you lost and who hatched. */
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
  let S = null;                         // { st, seen, asked }: the game, the last event shown, old hens already asked about
  const U = { tab: 'lot', queue: [], timer: null, skip: false, paused: false, sheet: null, setup: { years: 3, rivals: 3, name: '' }, working: null, tourAt: -1,
    selTile: null, sel: null, q: {}, night: false, posted: '', animating: false, morning: null, recent: [], todoOpen: false, schoolSel: null, flockSel: false, picked: [] };
  const fastBots = () => LS.get('cm.fast', false);
  const beat = big => U.skip ? 0 : (fastBots() ? (big ? 900 : 380) : (big ? 2600 : 1000));
  const myTurn = () => S && !S.st.over && CM.actor(S.st) === ME && !U.queue.length && !U.skip && !U.animating;
  const st = () => (U.viewOld && U.before ? U.before : S.st);  // during the night playback the lot shows the evening before
  const me = () => st().farms[ME];
  const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  const andList = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const hearts = n => `<span class="hearts" aria-label="${n} of ${CM.HEARTS} hearts">${'♥'.repeat(n)}<i>${'♥'.repeat(CM.HEARTS - n)}</i></span>`;
  const birdById = id => me().birds.find(b => b.id === id);
  const stageWord = b => CM.isDuck(b) ? ({ chick: 'duckling', young: b.s === 'r' ? 'young drake' : 'young duck', hen: 'duck', rooster: 'drake', old: b.pet ? 'retired pet duck' : 'old duck, stopped laying' })[CM.stageOf(b)] : ({ chick: b.sx === 'h' ? 'pullet chick' : b.sx === 'r' ? 'cockerel chick' : 'chick', young: b.s === 'r' ? 'cockerel' : 'pullet', hen: 'hen', rooster: 'rooster', old: b.pet ? 'retired pet' : 'old hen, stopped laying' })[CM.stageOf(b)];
  if (window.GameSave) GameSave.whoMoves = () => []; // one person on one device: nobody to alert

  // ---------- saving ----------
  const yearWords = (s, t) => s.eternal ? `Year ${CM.yearOf(t)}` : `Year ${Math.min(CM.yearOf(t), s.years)} of ${s.years}`;
  function info() { const s = st(), t = s.t; return { label: `${me().name} vs ${s.farms.length - 1} rivals${s.eternal ? ' · Eternal' : ''}`, detail: `${CM.seasonName(Math.min(t, s.end - 1))}, ${yearWords(s, t).toLowerCase()}` }; }
  function saveNow() { if (!S || !window.GameSave) return; if (S.st.over) { GameSave.clearLocal(); return; } GameSave.saveLocal({ v: 4, st: S.st, seen: S.seen, asked: S.asked, todo: S.todo || null, first: !!S.first, gseen: S.gseen || [], cel: S.cel || [], board: S.board || '', wp: S.wp || {} }, info()); }

  // ---------- the flow: rival turns, the night on the lot, the player's turn ----------
  const MY_NIGHT = { nestlost: 1, dirty: 1, overdue: 1, unsold: 1, culled: 1, helper: 1, dig: 1, old: 1, boss: 1, squabble: 1, pred: 1, hunger: 1, spoil: 1, lay: 1, ill: 1, cold: 1, crowd: 1, sick: 1, escape: 1, hatch: 1, grow: 1, retire: 1, broody: 1 };
  function take(newSt, fromMe) {
    if (window.CMSound) CMSound.take(S.st, newSt, fromMe);
    const old = S.st.evN, sameSeason = newSt.t === S.st.t; if (newSt.t > S.st.t) U.before = homeView(S.st); S.st = newSt;
    const fresh = newSt.over ? newSt.ev.filter(e => e.n > old).map(lastNight).filter(Boolean) : newSt.ev.filter(e => e.n > old);
    for (const e of fresh) {
      if (fromMe && e.f === ME && (e.k === 'collect' || e.k === 'clean') && window.Chores && Chores.open()) continue;   // the mini game shows its own score card
      // a milestone from your own tap: a toast with the fanfare, out of the way; one in the night: a card in the morning
      if (fromMe && sameSeason && e.f === ME && e.k === 'milestone') { msToast(e); continue; }
      if (e.f === ME && CELEBRATE[e.k] && e.big) { (S.cel = S.cel || []).push(e); continue; }   // a card when the season is yours again (see celebrate): Skip never loses one
      if (e.f === ME && e.lot) { if (e.k === 'lay' || e.k === 'regrow' || (e.k === 'pred' && e.res !== 'ate') || !MY_NIGHT[e.k] && !e.big) continue; U.queue.push(e); continue; }
      if (fromMe && e.f === ME && !e.big && !MY_NIGHT[e.k]) { if (!e.quiet || e.k === 'pet' || e.k === 'buy' || e.k === 'process' || e.k === 'keep') toast(e); continue; }
      if (e.f === ME && MY_NIGHT[e.k]) { if (e.k === 'lay' && !e.eggs) continue; U.queue.push(e); continue; }
      if (e.f != null && e.f !== ME) continue;   // the neighbours: one line a farm on the morning card (nbLine), never a strip to sit through
      if (e.f == null && !e.big) continue;
      U.queue.push(e);
    }
    S.seen = newSt.evN;
    saveNow();
  }
  // the last night of a game: what only matters next season is left out (a coop gone dirty, a hen to decide about,
  // a bird nobody bought), and so is the advice at the end of a line ("repair it ($2)", "reset the trap")
  const NO_NEXT = { dirty: 1, overdue: 1, retire: 1, broody: 1, unsold: 1, boss: 1, squabble: 1, sick: 1, escape: 1 };
  function lastNight(e) {
    if (e.f !== ME) return e;
    if (NO_NEXT[e.k] || (e.k === 'crowd' && !e.kills)) return null;
    const txt = String(e.txt).replace(/: repair it \(\$\d+\)\./, '.').replace(/ The latch is bent: it holds once more\. Repair it \(\$\d+\)\./, ' The latch is bent.').replace(/ Reset the trap \(\$\d+\)\./, '').replace(/ Clean it out[^.]*\.$/, '');
    return txt === e.txt ? e : Object.assign({}, e, { txt });
  }
  // the evening before, on the home farm (the night is played on it)
  function homeView(s) { const F = s.farms[ME]; return F && F.at ? Object.assign({}, s, { farms: s.farms.map((G, i) => i === ME ? CM.homeLot(G) : G) }) : s; }
  // a milestone or a farm fixed: a small card, with the fanfare, when the season is the player's again
  const CELEBRATE = { milestone: 1, fixed: 1 };
  function celebrate() {
    if (!S || S.st.over) return false;
    // the ones that came in since (S.cel, from take); milestones in a row share one card
    const due = S.cel || [];
    if (!due.length) return false;
    let e = due.shift();
    if (e.k === 'milestone') {
      const ks = (e.ms || []).slice();
      while (due.length && due[0].k === 'milestone') for (const k of due.shift().ms || []) if (ks.indexOf(k) < 0) ks.push(k);
      e = Object.assign({}, e, { ms: ks });
    }
    if (window.CMSound) CMSound.news(e);
    const b = $('big'); b.hidden = false; $('news').hidden = true;
    let inner;
    if (e.k === 'fixed') inner = `<div class="bigicon">${esc((CM.TROUBLES[e.trouble] || {}).i || '🏚️')}➜🏡</div><h2>Fixed!</h2><p>${esc(e.txt)}</p>`;
    else {
      const ks = (e.ms || []).filter(k => CM.MILESTONES[k]), n = Object.keys(me().ms || {}).length;
      inner = `<div class="bigicon">🏅</div><h2>Milestone${ks.length > 1 ? 's' : ''}!</h2><div class="mscel">${ks.slice(0, 4).map(k => `<p><span>${CM.MILESTONES[k].i}</span> ${esc(CM.MILESTONES[k].n)}</p>`).join('')}${ks.length > 4 ? `<p>and ${ks.length - 4} more</p>` : ''}</div><p class="hint">${n} of ${Object.keys(CM.MILESTONES).length} done.</p>`;
    }
    b.innerHTML = `<div class="bigcard ${e.k === 'fixed' ? 'fixed' : 'ms'}" role="dialog" aria-live="polite">${inner}<div class="row"><button class="btn go" data-a="next" type="button">Next</button>${e.k === 'fixed' ? '' : '<button class="btn" data-a="milestones" type="button">See all</button>'}</div></div>`;
    saveNow();
    return true;
  }
  function msToast(e) {
    const ks = (e.ms || []).filter(k => CM.MILESTONES[k]); if (!ks.length) return;
    if (window.CMSound) CMSound.news(e);
    setTimeout(() => toast({ txt: `🏅 Milestone! ${ks.map(k => `${CM.MILESTONES[k].i} ${CM.MILESTONES[k].n}`).join(' · ')}`, ms: true }), 700);
  }
  function act(a, keepSheet) {
    if (!myTurn()) return false;
    const why = CM.check(st(), ME, a);
    if (why) { toast({ txt: why, warn: true }); return false; }
    let ns;
    try { ns = CM.apply(st(), ME, a); } catch (e) { console.warn(e); toast({ txt: 'That did not work.', warn: true }); return false; }
    document.querySelectorAll('.toast.hasundo').forEach(x => x.remove()); if (U.waiting) U.waiting.forEach(m => { m.undo = 0; });   // the last thing built can no longer be undone: its Undo goes
    if (!keepSheet) closeSheet();
    const t0 = S.st.t;
    take(ns, true); rivals();
    if (a.t === 'end') { closeSheet(); U.working = null; U.tab = 'lot'; U.selTile = null; }
    if (S.st.t > t0 && U.before) U.night = true;   // the evening stays on the lot and in the header until the morning card (the fair's card comes before the night)
    render(); pump();
    return true;
  }
  function pump() {
    clearTimeout(U.timer); U.timer = null;
    if (!S || U.paused) return;
    if (U.queue.length) {
      if (U.skip) { U.queue.length = 0; U.animating = false; return pump(); }
      let e = U.queue.shift();
      // a rival's builds read as one line
      if (e.k === 'build' && e.f !== ME) { const parts = [e.txt]; while (U.queue[0] && U.queue[0].k === 'build' && U.queue[0].f === e.f) parts.push(U.queue.shift().txt); e = Object.assign({}, e, { txt: summarize(e.f, parts) }); }
      if (e.f === ME && MY_NIGHT[e.k] && !U.night) { U.night = true; U.tab = 'lot'; render(); toTop(); }
      const d = showNews(e);
      if (d !== -1) U.timer = setTimeout(pump, d != null ? d : beat(e.big));
      return;
    }
    hideNews();
    if (U.night) { U.night = false; render(); }
    if (st().over) { U.skip = false; return showEnd(); }
    const who = CM.actor(st());
    if (who !== ME) { rivals(); return pump(); }   // a save from before the neighbours played first
    if (U.skip) U.skip = false;
    U.working = null; hideNews(); render();
    if (celebrate()) return;
    if (window.GameSave) GameSave.flush();
    // the menu's "always collect": the night's eggs come in with one tap's losses, as soon as the season starts
    if (LS.get('cm.autoCollect', false) && CM.nestN(me()) && !me().trip) { act({ t: 'collect', how: 'all' }); return; }
    askOldHens();
  }
  // the neighbours play their whole turn at once, before the season is the player's (the engine puts a person's farm
  // last: DECISIONS.md, 2026-12-25). What they did is one line a farm on the morning card, and all of it a tap away.
  function rivals() {
    for (let i = 0; i < 4000 && S && !S.st.over && CM.actor(S.st) !== ME; i++) {
      const who = CM.actor(S.st), a = CMBot.act(S.st, who);
      let ns; try { ns = CM.apply(S.st, who, a); } catch (e) { console.warn(e); ns = CM.apply(S.st, who, CMBot.act(Object.assign({}, S.st, { acts: 99 }), who)); }
      take(ns, false);
    }
    if (!S || S.st.over) return;
    const t = S.st.t; S.wp = S.wp || {};
    if (S.wp[t] == null) { S.wp[t] = S.st.farms.map(F => CM.worth(S.st, F)); for (const k in S.wp) if (+k < t - 1) delete S.wp[k]; }
  }
  // ---------- who is winning: your place, always on screen ----------
  const ORD = ['1st', '2nd', '3rd', '4th'];
  function standing(s) {
    s = s || S.st; const rows = s.farms.map(F => ({ f: F.id, name: F.name, w: CM.worth(s, F) })).sort((a, b) => b.w - a.w || a.f - b.f), i = rows.findIndex(r => r.f === ME);
    return { rows, place: i, w: rows[i].w, other: i ? rows[0] : rows[1], gap: i ? rows[0].w - rows[i].w : rows[0].w - (rows[1] || rows[0]).w };
  }
  const lastWords = s => `${CM.SEASONS[(s.end - 1) % 4]} of year ${s.years}`;
  const goalWords = s => s.eternal ? 'Eternal: there is no last season and no winner. A farm worth more can do more.' : `How you win: be the farm worth the most after ${lastWords(s)}.`;
  const WORTH_WORDS = 'Worth = your cash + your birds at today\'s prices + half what your buildings cost.';
  function standLine() {
    const s = S.st, p = standing(); if (s.eternal || !p.other) return `Your farm is worth $${p.w}.`;
    return p.place === 0 ? (p.gap ? `You are 1st of ${p.rows.length}: $${p.gap} ahead of ${p.other.name}.` : `You are level with ${p.other.name} at the top.`) : `You are ${ORD[p.place]} of ${p.rows.length}: $${p.gap} behind ${p.other.name}, who leads.`;
  }
  const nbWords = (F, t, max) => CMTell.neighbour(S.st, F, t, max);
  function nbHtml(t) {
    const s = S.st, was = (S.wp || {})[t - 1];
    // one line a rival: who gained on you over the last season and by what (in the first Spring, and in a save from
    // before version 16: what the farm has done so far this season)
    return `<div class="mnb"><p class="standline">🏆 <b>${esc(standLine())}</b></p>${s.farms.filter(F => F.id !== ME).map(F => { const w = CM.worth(s, F), w0 = was ? was[F.id] : null, r = raceOf(F);
      return `<button class="nbrow ${r && r.d > 0 ? 'gain' : ''}" data-a="rival" data-f="${F.id}" type="button"><span class="nbn"><b>${esc(F.name)}</b><i>${w0 != null && w0 !== w ? `$${w0} → ` : ''}$${w}</i></span><small>${esc(r ? r.txt : nbWords(F, t, 96 - F.name.length))}</small></button>`; }).join('')}<p class="hint">The neighbours have played this season. Tap one to see the farm.</p></div>`;
  }
  const raceOf = F => (window.CMTell && CMTell.race ? CMTell.race(S.st, F, ME) : null);
  function standingSheet() {
    openSheet(() => { const s = S.st, p = standing();
      return `${closeBtn}<h2>🏆 Who is winning</h2><p class="goal"><b>${esc(goalWords(s))}</b> ${esc(WORTH_WORDS)}</p><p class="standline">${esc(standLine())}</p>${p.rows.map((r, i) => `<button class="standrow ${r.f === ME ? 'me' : ''}" data-a="${r.f === ME ? 'myWorth' : 'rival'}" data-f="${r.f}" type="button"><span>${i + 1}. ${esc(r.f === ME ? 'You' : r.name)}</span><b>$${r.w}</b><small>${esc(CM.worthWords(CM.worthParts(s.farms[r.f], s)).replace(/^\$-?\d+ = /, ''))}</small></button>`).join('')}${whyBox('place')}`; });
  }
  // ---------- Why? One answer at a time (tell.js); the next button is the next question; the last answer is how you win ----------
  function whyBtn(topic, arg) {
    if (!window.CMTell || !S) return ''; const q = CMTell.ask(S.st, ME, topic, arg);
    return q ? `<button class="whyb" data-a="why" data-topic="${topic}" data-arg="${esc(JSON.stringify(arg == null ? null : arg))}" type="button">❓ ${esc(q)}</button>` : '';
  }
  const whyBox = whyBtn;
  function whyOpen(topic, arg, n) {
    const Q = CMTell.steps(S.st, ME, topic, arg), k = Math.max(1, Math.min(n || 1, Q.length)), el = $('why'); U.why = { topic, arg, n: k };
    el.hidden = false;
    el.innerHTML = `<div class="whycard" role="dialog" aria-label="Why?"><button class="x" data-a="whyClose" type="button" aria-label="Close">✕</button>${Q.slice(0, k).map((x, i) => `<p class="whyq">${esc(x.q)}</p><p class="whya${i === Q.length - 1 ? ' win' : ''}">${i === Q.length - 1 ? '🏆 ' : ''}${esc(x.t)}</p>`).join('')}
      <div class="row">${k < Q.length ? `<button class="btn go" data-a="whyNext" type="button">${esc(Q[k].q)}</button>` : '<button class="btn go" data-a="whyClose" type="button">Got it</button>'}</div></div>`;
    const c = el.firstElementChild; c.scrollTop = c.scrollHeight;
  }
  // what a choice does to you, worked out on a copy of the game: "Cash $70 → $64. Worth $141 → $138."
  const tellA = a => { if (!window.CMTell || !S || !myTurn()) return ''; const w = CMTell.effectWords(S.st, ME, a); return w ? `<small class="tell">${esc(w)}</small>` : ''; };
  function rivalSheet(f) {
    openSheet(() => { const s = S.st, F = s.farms[f], t = s.t, all = s.ev.filter(e => e.f === f && e.t === t && !e.quiet && e.k !== 'end');
      return `${closeBtn}<h2>👀 ${esc(F.name)}</h2><div class="minilot">${Draw.lot(F, { mini: true, season: t % 4 })}</div>${worthBox(s, F)}<div class="kv"><span>Birds</span><b>${F.birds.length}</b></div><div class="kv"><span>Ribbons</span><b>${F.ribbons.length}</b></div>
        <h4>This season so far</h4>${all.length ? all.map(e => `<p class="nbl">${esc(e.txt.replace(F.name + ': ', '').replace(F.name + ' ', ''))}</p>`).join('') : '<p class="hint">Nothing yet.</p>'}`; });
  }
  function skipAll() { U.skip = true; clearTimeout(U.timer); U.animating = false; hideNews(); pump(); if (!U.skip) render(); }

  // ---------- the news strip, the night on the lot, the big moments ----------
  function showWorking(F) {
    const n = $('news'); n.hidden = false; n.className = 'news working';
    n.innerHTML = `<div class="nb"><span class="who">${esc(F.name)}</span> is working on their farm…</div>`;
  }
  function whoRow(names) {
    if (!names || !names.length) return '';
    const F = me(), list = names.map(n => F.birds.find(b => b.nm === n) || (F.graves || []).slice().reverse().find(g => g.nm === n)).filter(Boolean);
    return `<span class="whorow">${list.slice(0, 4).map(b => `<span class="mini">${Draw.portrait(Object.assign({ c: 0, q: [], rb: [] }, b), 34)}</span>`).join('')}</span>`;
  }
  function showNews(e) {
    if (window.CMSound) CMSound.news(e);
    if (e.k === 'season') { U.before = null; if (U.night) { U.night = false; render(); } }
    if (e.big) { showBig(e); return e.k === 'season' || e.k === 'fair' || e.k === 'over' ? -1 : null; }
    const n = $('news'); n.hidden = false; n.className = 'news' + (e.warn ? ' warn' : '') + (e.f === ME ? ' mine' : '');
    n.style.top = U.night ? Math.round($('sub').getBoundingClientRect().top + 4) + 'px' : '';
    let lead = '';
    if (e.k === 'pred') lead = `<span class="pic">${Draw.predator(e.pred, 34)}</span>`;
    const dice = e.dice && e.dice.length ? `<span class="dice">${e.dice.map(d => Draw.die(d, 24)).join('')}</span>` : '';
    const F = e.f != null ? st().farms[e.f] : null;
    if (e.f === ME && e.lot) { const nm = (me().farm2 || {}).nm || 'Your second farm'; n.innerHTML = `<div class="nb">${lead}<span><b>🏚️ ${esc(nm)}:</b> ${esc(e.txt.replace(nm + ': ', '').replace(nm + "'s ", 'The ').replace(nm + ' ', ''))}</span></div><button class="btn small" data-a="skip" type="button">Skip the night ⏭</button>`; $('big').hidden = true; return null; }
    if (e.f === ME && e.k === 'lay') e = Object.assign({}, e, { txt: `Your hens laid ${e.eggs} eggs.${e.top ? ` ${e.top} laid the most: ${e.topN}.` : ''}`, who: e.top ? [e.top] : null });
    const label = F && e.f !== ME ? `<b>${esc(F.name)}:</b> ` : '';
    n.innerHTML = `<div class="nb">${lead}${dice}${whoRow(e.f === ME ? e.who : null)}<span>${label}${esc(e.f !== ME && F ? e.txt.replace(F.name + ': ', '').replace(F.name + ' ', '') : e.txt)}</span></div><button class="btn small" data-a="skip" type="button">Skip the night ⏭</button>`;
    $('big').hidden = true;
    // at night the line sits in the strip above the lot: the strip grows to hold it, so no line lies over the farm
    if (U.night) { const g = document.querySelector('.nightgap'), need = n.offsetHeight + 8; if (g && need > (U.gapH || 112)) { U.gapH = need; g.style.minHeight = need + 'px'; } }
    if (e.f === ME && e.k === 'pred') return animPred(e);
    if (e.f === ME && e.k === 'lay') return floatEggs(e);
    if (e.f === ME && e.at) pulseTile(e.at, e.warn ? 'bad' : 'good');
    return null;
  }
  // a predator walks in from its side (or drops out of the sky) and we see what stops it; rats stay inside a coop
  function animPred(e) {
    const svg = document.querySelector('#main .lotsvg'), fx = svg && svg.querySelector('#fx');
    if (!fx || U.skip) return beat(true);
    const F = me(), TS = Draw.TS, sz = Draw.lotSize(F);
    const ctr = k => { const p = Draw.tileXY(F, k); return { x: p.x + TS / 2, y: p.y + TS / 2 }; };
    let pts = [];
    const h0 = Draw.FIELD + TS * F.H + Draw.ROAD;
    if (e.sky) { const t = e.at ? ctr(e.at) : { x: sz.w / 2, y: sz.h / 2 }; pts = [{ x: t.x - 80, y: -30 }, t]; }
    else if (e.inside) { const t = e.at ? ctr(e.at) : { x: sz.w / 2, y: sz.h / 2 }; pts = [{ x: t.x - 20, y: t.y + 18 }, t]; }
    else {
      const edge = e.edge || 'field', lane = e.lane != null ? e.lane : e.col != null ? e.col : 0;
      const p0 = Draw.laneEntry(F, edge, lane, h0), out = { field: { x: p0.x, y: -20 }, road: { x: p0.x, y: h0 + 10 }, woods: { x: -30, y: p0.y }, hedge: { x: sz.w + 30, y: p0.y } }[edge];
      const far = { field: { x: p0.x, y: h0 + 20 }, road: { x: p0.x, y: -20 }, woods: { x: sz.w + 30, y: p0.y }, hedge: { x: -30, y: p0.y } }[edge];
      pts = [out, p0].concat((e.path || []).map(ctr));
      if (e.at && (e.res === 'ate' || e.res === 'dog' || e.res === 'watch')) pts.push(ctr(e.at));
      if (e.res === 'nothing') pts.push(far);
    }
    const step = fastBots() ? 140 : 300;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'pwalk'); g.style.transition = `transform ${step}ms linear`;
    g.innerHTML = `<g transform="translate(-26 -36)"><svg width="52" height="41" viewBox="0 0 64 50" overflow="visible">${Draw.predSvgInner(e.pred)}</svg></g>`;
    g.setAttribute('transform', `translate(${pts[0].x} ${pts[0].y})`);
    g.style.transform = `translate(${pts[0].x}px, ${pts[0].y}px)`;
    g.removeAttribute('transform');
    fx.appendChild(g);
    if (e.path) for (const k of e.path) { const p = ctr(k); const d = document.createElementNS('http://www.w3.org/2000/svg', 'g'); d.innerHTML = `<circle cx="${p.x - 6}" cy="${p.y + 8}" r="2.4" fill="#5a3d1e" opacity=".5"/><circle cx="${p.x + 5}" cy="${p.y - 4}" r="2.4" fill="#5a3d1e" opacity=".5"/>`; fx.insertBefore(d, g); }
    U.animating = true;
    let i = 1;
    const next = () => {
      if (!g.isConnected) return;
      if (i < pts.length) { g.style.transform = `translate(${pts[i].x}px, ${pts[i].y}px)`; i++; setTimeout(next, step); return; }
      const at = e.at ? ctr(e.at) : pts[pts.length - 1];
      const txt = { watch: `${e.helper || 'The watch'} scared it off!`, dog: `${e.helper || 'The dog'} chased it off!`, cat: `${e.helper || 'The cat'} caught ${e.n > 1 ? e.n + ' rats' : 'a rat'}!`, fence: e.broke ? 'Fence held, and broke!' : 'Fence held!', lock: e.broke ? 'Lock held, and broke!' : 'Lock held!', net: e.broke ? 'Netting held, and tore!' : 'Netting held!', trap: 'Caught!', ate: e.who && e.who.length ? '− ' + e.who.join(', ') + (e.roo ? ` (${e.roo} fought)` : '') : (e.roo ? `${e.roo} fought it off!` : e.eggs ? `− ${e.eggs} eggs` : e.bags ? '− a bag of feed' : 'Missed!'), nothing: 'Nothing here' }[e.res] || '';
      const good = e.res !== 'ate' || !(e.who && e.who.length);
      const b = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const w = Math.max(70, txt.length * 7.2 + 16);
      b.innerHTML = `<rect x="${clampX(at.x - w / 2, sz.w, w)}" y="${Math.max(2, at.y - 46)}" width="${w}" height="24" rx="12" fill="${good ? '#2f7d32' : '#b3261e'}" stroke="#fff" stroke-width="2"/><text x="${clampX(at.x - w / 2, sz.w, w) + w / 2}" y="${Math.max(2, at.y - 46) + 16}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#fff">${esc(txt)}</text>`;
      b.setAttribute('class', 'bubble'); fx.appendChild(b);
      if (e.res === 'fence' || e.res === 'lock' || e.res === 'net' || e.res === 'trap' || e.res === 'watch' || e.res === 'dog') { if (e.res !== 'trap') { g.style.transform = `translate(${pts[Math.max(0, pts.length - 2)].x}px, ${pts[Math.max(0, pts.length - 2)].y - 20}px)`; } g.style.opacity = e.res === 'trap' ? '.6' : '.0'; g.style.transition = `transform 600ms ease-out, opacity 900ms`; }
      if (e.res === 'ate') { svg.classList.add('shake'); setTimeout(() => svg.classList.remove('shake'), 500); }
      U.animating = false;
    };
    setTimeout(next, 60);
    return (pts.length + 1) * step + (fastBots() ? 900 : 2200);
  }
  function clampX(x, w, bw) { return Math.max(2, Math.min(w - bw - 2, x)); }
  function floatEggs(e) {
    const svg = document.querySelector('#main .lotsvg'), fx = svg && svg.querySelector('#fx');
    if (!fx || !e.laid) return beat(false);
    const F = me(), TS = Draw.TS;
    for (const k in e.laid) {
      const p = Draw.tileXY(F, k); const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'floatup');
      g.innerHTML = `<rect x="${p.x + 4}" y="${p.y - 4}" width="${TS - 8}" height="22" rx="11" fill="#fffbe9" stroke="#c9a868" stroke-width="1.5"/><text x="${p.x + TS / 2}" y="${p.y + 12}" text-anchor="middle" font-size="13" font-weight="800" fill="#7a3b12">+${e.laid[k]} 🥚</text>`;
      fx.appendChild(g);
    }
    return beat(false) + 400;
  }
  function pulseTile(k, cls) {
    const r = document.querySelector(`#main .lotsvg rect.tap[data-k="${k}"]`);
    if (r) { r.classList.add('pulse', cls); setTimeout(() => r.classList.remove('pulse', cls), 1600); }
  }
  function showBig(e) {
    const b = $('big'); b.hidden = false; $('news').hidden = true;
    let art = '', title = '', body = `<p>${esc(e.txt)}</p>`;
    if (e.k === 'season') { art = `<div class="bigicon">${SICON[e.t % 4]}</div>`; title = e.txt; body = morningReport(e.t); }
    else if (e.k === 'fairsoon') { art = `<div class="ribrow">${Draw.ribbon(0, 40)}${Draw.ribbon(1, 40)}</div>`; title = 'County fair this Summer'; body = `<p>At the end of this season your best hen, rooster and young bird walk the ring. Hearts count: spend time with the birds you mean to show. The Fair tab has tips and the fair-day games.</p>${window.CMFair && e.t === st().t ? `<div class="tipsmini">${CMFair.tipsHtml({ compact: true })}</div>` : ''}`; }
    else if (e.k === 'fair') { const j = st().fairs.findIndex(f => f.t === e.t); return showFair(j >= 0 ? j : e.fair); }   // by its season: a long game drops old fairs
    else if (e.k === 'over') { art = Draw.logo(220); title = 'The last season is over'; body = `${ctrMorning(st().t, true)}<p>Now every farm is counted: cash in full, birds at today's price, buildings at half.</p>`; }
    else if (e.k === 'land') { art = '<div class="bigicon">🌾</div>'; title = 'More land'; }
    else if (e.k === 'pred') { art = Draw.predator(e.pred, 110); title = 'At a rival farm'; }
    else if (e.k === 'buyfarm') { art = `<div class="bigicon">🏚️</div>`; title = 'A second farm'; body = `<p>${esc(e.txt)}</p><p class="hint">Switch farms with the tabs above the lot.</p>`; }
    b.innerHTML = `<div class="bigcard ${e.warn ? 'warn' : ''}" role="dialog" aria-live="polite">${art}<h2>${esc(title)}</h2>${body}
      <div class="row"><button class="btn go" data-a="next" type="button">${e.k === 'season' ? 'Start the season' : e.k === 'over' ? 'See who won ▶' : 'Next'}</button>${e.k === 'season' || e.k === 'over' ? '' : `<button class="btn" data-a="skip" type="button">${st().over ? 'Skip to the end ⏭' : 'Skip to my turn ⏭'}</button>`}</div></div>`;
  }
  // the morning: what last night did to your farm, by name
  function morningReport(t) {
    const cur = S && t === S.st.t && !S.st.over;
    if (t === 0) return `<p class="lead">Welcome to your acre. Six hens and a rooster called ${esc((me().birds.find(b => b.s === 'r') || {}).nm || 'Rusty')} came with the farm.</p><p class="goal">🏆 <b>${esc(goalWords(S.st))}</b> ${esc(WORTH_WORDS)}</p>${cur ? nbHtml(t) : ''}<p class="hint">Tap any bird on the lot to meet her. Tap an empty square to build.</p>`;
    const evs = st().ev.filter(e => e.t === t - 1 && e.f === ME);
    const lost = [], born = [], good = [], mood = [], helped = [], market = [], night = [];
    let eggs = 0, eggs2 = 0;
    for (const e of evs) {
      if (e.who && (e.k === 'pred' && e.res === 'ate' || e.k === 'hunger' || e.k === 'ill' || e.k === 'cold' || e.k === 'crowd' || e.k === 'old')) for (const n of e.who) lost.push({ n, how: e.k === 'pred' ? 'taken by ' + ((CM.PRED[e.pred] || {}).who || 'a ' + e.pred) : e.k === 'hunger' ? 'starved' : e.k === 'ill' ? 'died of illness' : e.k === 'cold' ? 'the cold snap' : e.k === 'old' ? 'died of old age' : 'lost in the crush' });
      // last night's visitors, said plainly: where each came from, what stopped it or what it took, what it broke
      if (e.k === 'pred' || e.k === 'dig' || e.k === 'cat' || e.k === 'dog') night.push(e);
      if (e.k === 'lay') { if (e.lot) { eggs2 += e.eggs || 0; continue; } eggs = e.eggs; if (e.top) good.push(`${e.top} laid the most: ${e.topN} eggs.`); }
      if (e.k === 'hatch' && e.n) born.push(e);
      if (e.k === 'helper') helped.push(e.txt);
      if (e.k === 'unsold' || e.k === 'culled' || e.k === 'sold') market.push(e);
      if ((e.k === 'boss' || e.k === 'squabble') && st().ev.some(x => x.k === e.k && x.f === ME && x.t === e.t - 1 && x.txt === e.txt)) continue;  // said last season already
      if (e.k === 'boss' || e.k === 'squabble' || e.k === 'escape' || e.k === 'sick' || e.k === 'retire' || e.k === 'broody' || e.k === 'grow') mood.push(e);
    }
    const F = me(), g = F.graves || [];
    let h = `<div class="morning">${cur && !S.st.eternal && t === S.st.end - 1 ? `<p class="lastseason">⏳ <b>Last season.</b> What you hold tonight is your score: cash in full, birds at today's price, buildings at half. Nothing you buy today has time to pay for itself.</p>` : ''}${cur ? nbHtml(t) : ''}`;
    if (lost.length) h += `<div class="mloss"><h3>We lost</h3>${lost.map(x => { const gr = g.slice().reverse().find(z => z.nm === x.n); return gr ? `<button class="mrow" data-a="bird" data-id="${gr.id}" type="button">${Draw.portrait(ghost(gr), 44)}<div><b>${esc(x.n)}</b><small>${esc(cap(howWords(gr)))}${gr.eg && gr.s === 'h' ? `, ${gr.eg} eggs in her life` : ''}</small><small class="ep">${esc(epitaph(gr))}</small></div></button>` : `<div class="mrow"><div><b>${esc(x.n)}</b><small>${esc(x.how)}</small></div></div>`; }).join('')}<p class="hint">${lost.length > 1 ? 'They rest' : 'A headstone stands'} under the old apple tree at the top of your lot. Tap ${lost.length > 1 ? 'a name' : 'the name'} to read ${lost.length > 1 ? 'their stories' : 'the story'}.</p></div>`;
    if (lost.length) { const pine = {}; for (const b of F.birds) if (b.miss && b.mt === st().t - 1) { const L = CM.homeLetter(F, b.h); (pine[L] = pine[L] || new Set()).add(b.miss); } const lines = Object.keys(pine).map(L => `The hens of coop ${L} are quiet today: they miss ${andList([...pine[L]])} (a heart each).`); if (lines.length) h += `<div class="mmood">${lines.map(x => `<p>🕯️ ${esc(x)}</p>`).join('')}</div>`; }
    if (night.length) h += `<div class="mnight"><h3>Last night</h3>${night.map(e => { const bad = e.res === 'ate' && ((e.who || []).length || e.eggs || e.bags) || e.k === 'cat' || e.k === 'dog'; return `<p class="${bad ? 'warn' : ''}">${CM.PRED[e.pred] ? `<span class="pic">${Draw.predator(e.pred, 26)}</span>` : e.k === 'cat' || e.k === 'dog' ? `<span class="pic">${Draw.farmAnimal(e.k, 26)}</span>` : ''}${bad ? '' : '✓ '}${esc(e.txt)}</p>`; }).join('')}${night.some(e => e.broke) ? `<p class="hint">🔧 Broken defences don't work until repaired: tap them on the lot ($${CM.REPAIR} each)${CM.helpOf(me(), 'hand') ? ', or your chore hand mends them at dawn' : ', or hire a chore hand to mend them'}.</p>` : ''}</div>`;
    // (finding L9, 2026-12-26: "place, last night, what I won; fold the rest")
    const nl = evs.filter(e => e.k === 'nestlost');
    if (nl.length) h += `<div class="mnest">${nl.map(e => `<p class="warn">🥚 ${esc(e.txt)}</p>`).join('')}</div>`;
    h += ctrMorning(t);
    const wait = t === st().t ? CM.nestN(F) : 0;
    if (F.farm2 && eggs2) h += `<p>🏚️ ${esc(F.farm2.nm)}: ${eggs2} eggs laid there.</p>`;
    h += `<p>🥚 ${eggs} eggs laid${wait ? `: ${wait} wait in the nest boxes. Tap the basket on a coop to collect them, or collect all at once from the to-do list` : ''}. ${F.birds.length} birds on the lot. $${F.cash} in the tin.</p>`;
    const th = CM.threats(st(), F).filter(x => x.when === 'tonight');
    if (th.length) h += `<p class="hint">Tonight: ${esc(th.map(x => x.txt).join('; '))}.</p>`;
    // the rest of the morning's news, folded shut: who laid most, the helpers, hatchings, moods, sales, prices, dirt
    let more = '';
    if (good.length) more += `<div class="mgood">${good.map(x => `<p>✓ ${esc(x)}</p>`).join('')}</div>`;
    if (helped.length) more += `<div class="mhelp">${helped.map(x => `<p>🧑‍🌾 ${esc(x)}</p>`).join('')}</div>`;
    if (born.length) more += born.map(x => `<div class="mborn"><div><p>🐣 ${esc(x.txt)}</p>${(x.who || []).length ? `<div class="birdgrid">${x.who.map(n => F.birds.find(b => b.nm === n)).filter(Boolean).map(b => `<button class="bchip" data-a="bird" data-id="${b.id}" type="button">${Draw.portrait(b, 40)}<small>${esc(b.nm)}</small></button>`).join('')}</div>` : ''}</div></div>`).join('');
    const MI = { boss: '😠', squabble: '🐓', escape: '🏃', sick: '🤒', retire: '🧓', broody: '🪺', grow: '🌱' };
    if (mood.length) more += `<div class="mmood">${mood.map(e => `<p>${MI[e.k]} ${esc(e.txt)}</p>`).join('')}</div>`;
    if (market.length) more += `<div class="mmarket">${market.map(e => `<p class="${e.k === 'unsold' ? 'warn' : ''}">${e.k === 'unsold' ? '⚠️' : e.k === 'sold' ? '💰' : '🏷️'} ${esc(e.txt)}</p>`).join('')}</div>`;
    const pn = st().ev.find(e => e.k === 'prices' && e.t === t);
    if (pn) more += `<p class="mprices">📈 ${esc(pn.txt)} <button class="linkbtn small" data-a="tab" data-tab="market" type="button">Prices</button></p>`;
    const dz = evs.filter(e => e.k === 'dirty' || e.k === 'overdue' || (e.k === 'clean' && e.lvl == null));
    if (dz.length) more += `<div class="mmood">${dz.map(e => `<p class="${e.k === 'clean' ? '' : 'warn'}">🧹 ${esc(e.txt)}</p>`).join('')}</div>`;
    if (more) { const n = (more.match(/<p[ >]/g) || []).length, w = (more.match(/class="warn"/g) || []).length;
      h += `<details class="mmore"><summary>🗞️ The rest of the news (${n}${w ? `, ${w} to see to` : ''})</summary>${more}</details>`; }
    return h + '</div>';
  }
  function hideNews() { $('news').hidden = true; $('big').hidden = true; }
  // a building or a lock bought by one tap can be taken back, until anything else is done: Undo sits on its message
  function undoable(was) {
    U.undo = { was, now: S.st, cash: was.farms[ME].cash - S.st.farms[ME].cash };
    // the Undo rides on the message of what was built, shown now or waiting for the card to close
    const m = U.waiting && U.waiting.length ? U.waiting[U.waiting.length - 1] : U.shown; if (!m) return;
    m.undo = 1;
    if (m.el && m.el.parentNode) addUndo(m.el);
  }
  function undo() {
    const u = U.undo; U.undo = null; document.querySelectorAll('.toast.hasundo').forEach(x => x.remove());
    if (!u || !S || S.st !== u.now || !myTurn()) { toast({ txt: 'Too late to undo that.', warn: true }); return; }
    S.st = u.was; S.seen = u.was.evN; closeSheet(); saveNow(); render();
    toast({ txt: `Undone${u.cash ? `: $${u.cash} back` : ''}.` });
  }
  // A message never lies on a card, a job or a report: while one is open it waits, and one already up steps aside
  // and comes back when the card has closed.
  const cardOpen = () => ['sheet', 'big', 'why', 'coach', 'minigame'].some(id => { const e = document.getElementById(id); return e && !e.hidden && getComputedStyle(e).display !== 'none'; });
  function toast(e) {
    const name = S && me().name, txt = name ? String(e.txt).replace(name + ': ', '').replace(new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' '), '') : e.txt;
    if (S) { U.recent.push({ txt: cap(txt), warn: !!e.warn, when: `${CM.seasonName(st().t)} Y${CM.yearOf(st().t)}` }); if (U.recent.length > 8) U.recent.shift(); }
    const m = { e, txt };
    U.waiting = U.waiting || [];
    if (cardOpen()) { U.waiting.push(m); if (U.waiting.length > 3) U.waiting.shift(); watchToasts(); return m; }
    showToast(m); return m;
  }
  function showToast(m) {
    const e = m.e, t = document.createElement('div'); t.className = 'toast' + (e.warn ? ' warn' : '') + (e.ms ? ' ms' : '');
    t.innerHTML = (e.dice ? `<span class="dice">${e.dice.map(d => Draw.die(d, 24)).join('')}</span>` : '') + `<span>${esc(cap(m.txt))}</span>`;
    const box = $('toasts');
    box.textContent = '';   // one message at a time
    box.appendChild(t); U.shown = m; m.el = t;
    if (m.undo && U.undo) addUndo(t);
    setTimeout(function go() { if (t.classList.contains('hasundo') && !t.dataset.kept) { t.dataset.kept = 1; setTimeout(go, 3400); return; } t.classList.add('gone'); setTimeout(() => t.remove(), 600); if (U.shown === m) U.shown = null; }, 2800);   // an Undo stays twice as long
    watchToasts();
  }
  function addUndo(t) { if (t.classList.contains('hasundo')) return; const b = document.createElement('button'); b.className = 'btn small undo'; b.type = 'button'; b.dataset.a = 'undo'; b.textContent = 'Undo'; t.appendChild(b); t.classList.add('hasundo'); }
  function watchToasts() {
    if (U.toastWatch) return;
    U.toastWatch = setInterval(() => {
      const open = cardOpen(), box = $('toasts');
      if (open && box.firstChild) { const m = U.shown; box.textContent = ''; if (m && !m.back) { m.back = 1; U.waiting.unshift(m); } U.shown = null; }
      else if (!open && !box.firstChild && U.waiting.length) showToast(U.waiting.shift());
      if (!U.waiting.length && !box.firstChild) { clearInterval(U.toastWatch); U.toastWatch = 0; }
    }, 150);
  }

  // ---------- the county fair: named birds walk the ring and the judge says why ----------
  function judgeSays(r, F) {
    const lines = [];
    const her = r.s === 'r' ? 'him' : 'her', she = r.s === 'r' ? 'He' : 'She';
    if (r.c >= 4) lines.push(`${she}'s calm and glossy. Somebody loves this bird.`);
    else if (r.c <= 1) lines.push(`A bit ragged. ${she}'s been through a hard season.`);
    if (r.q.indexOf('showoff') >= 0) lines.push(`Struts like ${r.s === 'r' ? 'he owns' : 'she owns'} the ring.`);
    if (r.q.indexOf('timid') >= 0) lines.push(`Shy in front of the crowd.`);
    if (r.q.indexOf('bossy') >= 0) lines.push(`Pecked the judge's pencil.`);
    if (r.gs >= 1) lines.push(`Good bloodline: you can see it in ${r.s === 'r' ? 'his' : 'her'} carriage.`);
    if (r.b === 'silkie') lines.push('Lovely fluff.');
    if (r.b === 'orpington') lines.push('What a big, soft, golden bird.');
    if (r.b === 'marans') lines.push('Those feathered legs, and that copper!');
    if (r.b === 'eeg' || r.b === 'olive') lines.push('Look at those muffs.');
    if (r.b === 'leghorn') lines.push(r.s === 'r' ? 'A comb you can see from the stands.' : 'Bright as a sheet on the line.');
    if (r.lk && r.lk.mark === 2) lines.push('Beautiful markings.');
    if (r.lk && r.lk.comb === 1) lines.push('A neat rose comb.');
    if (r.roll === 6) lines.push(`The judge can't look away from ${her}.`);
    if (r.roll === 1) lines.push('The judge barely looked up.');
    if (!lines.length) lines.push(r.s === 'r' ? 'A fine, upstanding rooster.' : r.b === 'red' || r.b === 'sexlink' || r.b === 'leghorn' ? 'A sound, honest working hen.' : 'A tidy bird.');
    return lines.slice(0, 2).join(' ');
  }
  function fairResultHtml(i) {
    const fr = st().fairs[i]; if (!fr) return '';
    return fr.classes.map(cl => `<div class="ring"><h3>${esc(CM.CLASSES[cl.c].n)}</h3>${cl.rows.map(r => {
      const F = st().farms[r.f];
      return `<div class="entrant ${r.f === ME ? 'me' : ''}">${Draw.portrait({ b: r.b, s: r.s, lk: r.lk, c: r.c, q: r.q }, 64)}<div class="einfo"><b>${esc(r.nm)}</b> <small>${esc(F.name)}</small><p class="judge">“${esc(judgeSays(r, F))}”</p><small>Show ${r.show} + judge ${Draw.die(r.roll, 16)}${r.eff !== r.roll ? ` → ${r.eff}` : ''}${r.mini ? ` + 🎪 ${r.mini}` : ''} = <b>${r.score}</b></small>${window.CMFair ? CMFair.miniLine(r) : ''}${r.f === ME && window.CMFair ? `<small class="why">${esc(CMFair.placingWhy(fr, cl, r))}</small>` : ''}</div>${r.place != null ? Draw.ribbon(r.place, 34) : ''}</div>`;
    }).join('')}</div>`).join('') + (fr.bis ? `<p class="bis">🏆 Best in Show: <b>${esc(fr.bis.nm)}</b> of ${esc(st().farms[fr.bis.f].name)} (+$${CM.BIS})</p>` : '');
  }
  function showFair(i) {
    const b = $('big'); b.hidden = false; $('news').hidden = true;
    const mine = st().farms[ME].ribbons.filter(r => r.t === st().fairs[i].t);
    b.innerHTML = `<div class="bigcard fair" role="dialog"><div class="ribrow">${mine.length ? mine.slice(0, 5).map(r => Draw.ribbon(r.c === 'bis' ? 0 : r.place, 40)).join('') : '<span class="fairicon" aria-hidden="true">🎪</span>'}</div><h2>The county fair</h2>
      <p class="lead">${mine.length ? `You took home ${mine.length} ribbon${mine.length > 1 ? 's' : ''}: ${esc(mine.map(r => `${r.nm} (${r.c === 'bis' ? 'Best in Show' : (r.place === 0 ? '1st, ' : '2nd, ') + CM.CLASSES[r.c].n.toLowerCase()})`).join('; '))}.` : 'No ribbons for you this year.'}</p>${fairResultHtml(i)}
      <div class="row"><button class="btn go" data-a="next" type="button">Home</button></div></div>`;
  }

  // ---------- advice: one line, always the most useful next thing ----------
  function undecidedOld() { return me().birds.filter(b => CM.stageOf(b) === 'old' && !b.pet && !b.fs); }   // for sale is a decision too
  // fertile eggs to hold back for broody hens who have none under them yet
  function keepFertile(F) { return Math.min(CM.fertN(F), F.birds.filter(b => b.br && !b.sit).length * CM.SIT_MAX); }
  // fertile eggs, lot by lot: "Barred × Red: 8 → Sex-link"
  const bn = k => CM.BREED[k] ? CM.BREED[k].n : k;
  const pairName = L => `${bn(L.damB)} × ${bn(L.sireB)}`;
  const manyCoops = F => CM.homes(F).filter(H => H.rooster).length > 1;
  function lotLine(F, L) { return `${L.ck === 'trader' ? 'From the trader: ' : manyCoops(F) ? `Coop ${L.letter}: ` : ''}${pairName(L)}: ${L.n} → ${bn(L.breed)}`; }
  function lotWords(F, L) { return L.ck === 'trader' ? `${L.n} ${pairName(L)} egg${L.n > 1 ? 's' : ''} from the travelling trader: set them tonight, or they spoil` : `${L.n} ${pairName(L)} egg${L.n > 1 ? 's' : ''} from coop ${L.letter} (laid by ${andList(L.dams)}, father ${L.sireNm})`; }
  // a sample bird to show what the chicks of a lot grow into
  const sampleOf = (br, sex) => ({ b: br, s: sex || 'h', lk: { col: 0, comb: 1, mark: 0 }, c: 2, q: [] });
  function sellableDz(F) { return Math.floor(Math.max(0, CM.eggTotal(F) - keepFertile(F)) / 12); }
  function advice() {
    const s = st(), F = me();
    if (F.trip) return { txt: 'You are at the market. Sell, buy, then drive home.', tab: 'market' };
    const old = undecidedOld();
    if (old.length) return { txt: `${old[0].nm} has stopped laying. Keep her as a pet, sell her or process her? Tap her.`, bird: old[0].id };
    const need = CM.feedNeed(F, s.t);
    if (F.feed < need && !F.tripped) return { warn: true, txt: `Feed: ${F.feed} of the ${need} bags your birds eat tonight. Drive to market for more.`, tab: 'market' };
    if (F.feed < need) return { warn: true, txt: `Short of feed: ${F.feed} of ${need} bags. The neighbour will sell you ${need - F.feed} at $${CM.NEIGHBOUR_BAG} a bag with tonight's bills; skip that and ${andList(CM.hungerVictims(F, need - F.feed).map(b => b.nm)) || 'someone'} will starve.` };
    // chicks leaving the brooder tonight need room in a coop
    const grads = F.birds.filter(b => b.s === 'c' && !b.nb && F.lot[b.h] && F.lot[b.h].k === 'brooder');
    if (grads.length && grads.length * CM.PLACE.young > CM.freeRoom(F)) return { warn: true, txt: `${grads.length} chicks leave the brooder tonight as pullets and cockerels, half a place each, and the coops have room for ${CM.freeRoom(F)}. Build a run, or sell some.` };
    for (const th of CM.threats(s, F)) if (th.when === 'tonight') {
      const P = CM.PRED[th.k];
      if (P && P.ground && th.edge) {
        const ways = CM.wayIn(s, F, th), open = ways.filter(m => m.res === 'open' && !m.guard);
        if (open.length) {
          const x = open[0], lockable = P.lock && /coop|brooder|shed/.test(x.what) && !/run/.test(x.what);
          // is there an empty square on that way in, before what it would reach?
          const steps = CM.laneSteps(F, th.edge, x.lane), stop = steps.findIndex(z => z.k === x.at || z.look.indexOf(x.at) >= 0), room = steps.slice(0, stop < 0 ? steps.length : stop + 1).some(z => !F.lot[z.k]);
          const gap = `${th.k === 'snake' ? 'a trap' : 'a fence or trap'} between ${CM.EDGE_N[th.edge]} and ${x.what}`;
          const fix = lockable ? `lock ${x.what} ($${CM.UP.lock.p}), or put ${gap}` : room ? `put ${gap}` : `nothing fits between ${CM.EDGE_N[th.edge]} and ${x.what}. A night watch, or a dog's kennel beside it, guards it`;
          const many = th.den ? 'It knows its way in' : `${open.length} of ${ways.length} ways in are open (red)`;
          // when the to-do bar already names tonight's animal and its ways in, the hint is only what to do
          return { warn: true, txt: `${P.n} tonight: ${fix}. ${many}.${!th.den && !th.clue && F.pets < CM.PETS && ways.length > 2 ? ' Its tracks (a visit) show which half.' : ''}`, short: `${cap(fix)}.`, fix, head: P.n + ' tonight' };
        }
      }
      if (P && !P.ground && CM.homes(F).some(H => H.runs.some(k => !F.lot[k].net) && H.birds.length)) return { warn: true, txt: `${th.txt}. Tap a run and add netting ($${CM.UP.net.p}).` };
    }
    const sitter = F.birds.find(b => b.br && b.sit);
    if (sitter) { const H = CM.homeOf(F, sitter.h); if (H && H.exact + sitter.sit * CM.PLACE.chick > H.room) return { warn: true, txt: `${sitter.nm}'s ${sitter.sit} eggs hatch tonight; four chicks take one place, and coop ${H.letter} has ${H.units} of ${H.room} taken. Build a run, or move birds out.` }; }
    for (const H of CM.homes(F)) if (!H.crowded) { const g = CM.growth(H.birds); if (g[1] > H.room && s.t + 1 < s.end) return { warn: true, txt: `${cap(H.name)} runs out of room next season, when its young grow: ${placeN(g[1])} of ${H.room} places. Tap to move a family, sell some or build.`, tile: H.key }; }
    const broody = F.birds.find(b => b.br && !b.sit);
    if (broody) return { txt: CM.fertN(F) ? `${broody.nm} is broody: give her eggs to hatch, or lift her off the nest and she lays tonight.` : `${broody.nm} is broody and won't lay. Lift her off the nest: tap her.`, bird: broody.id };
    const crowd = CM.homes(F).find(H => H.crowded);
    if (crowd) return { warn: true, txt: `Coop ${crowd.letter} is crowded (${crowd.units} places taken of ${crowd.room}). Build a run beside it, move birds, or sell some.` };
    if (CM.eggTotal(F) >= 12 && !F.tripped) return { txt: `${CM.eggTotal(F)} eggs go bad tonight. Sell them at market${CM.fertN(F) >= 12 ? ': fertile ones fetch more as hatching eggs' : ''}.`, tab: 'market' };
    const aging = F.birds.filter(b => b.s === 'h' && b.a >= CM.OLD - 2 && b.a < CM.OLD);
    if (aging.length >= 2 && s.end - s.t > 2 && !F.tripped) return { txt: `${aging.slice(0, 3).map(b => b.nm).join(', ')}${aging.length > 3 ? ' and others' : ''} will stop laying within 2 seasons. Hatch or buy young hens now so they are laying when the old girls stop.`, tab: 'market' };
    if (CM.isFair(s.t) && !F.entries.length) return { txt: 'The fair is tonight. Tap here, then "Pack the crate" at the top of the Fair tab.', tab: 'fair' };
    if (F.pets < CM.PETS && F.birds.some(b => b.s !== 'c')) return { txt: `You have time for ${CM.PETS - F.pets} more bird${CM.PETS - F.pets > 1 ? 's' : ''} this season. Tap one and spend time with her: hearts mean more eggs and fair ribbons.` };
    if (!F.tripped) return { txt: 'Drive to market: sell eggs, buy feed and birds.', tab: 'market' };
    if (CM.freeRoom(F) === 0 && s.end - s.t > 2) return { txt: 'Every coop is full. Tap an empty square beside a coop to build a run.' };
    return { txt: 'All set. End the season when you are ready.' };
  }

  // tonight's worst danger that is still open, and what to do about it: one line, always at the top. The animal
  // with the most ways in open comes first, then a bird of prey over runs with no netting, then the feed.
  // { txt, id: its to-do line, threat: its place in threats() | tab | tile }
  function danger() {
    if (!S || S.st.over) return null;
    const s = st(), F = me(), th = CM.threats(s, F);
    let best = null, bestN = 0, sky = null;
    th.forEach((x, i) => {
      if (x.when !== 'tonight') return;
      const P = CM.PRED[x.k]; if (!P || P.inside) return;
      if (!P.ground) {
        const runs = []; for (const H of CM.homes(F)) if (H.birds.some(b => b.s !== 'c')) for (const k of H.runs) if (!F.lot[k].net) runs.push(k);
        if (runs.length && !sky) sky = { warn: true, danger: true, id: 'sky:' + x.k, threat: i, txt: `${P.n} overhead tonight: put netting on ${runs.length > 1 ? `your ${runs.length} runs` : 'the run'} ($${CM.UP.net.p}${runs.length > 1 ? ' each' : ''}). Tap a run.` };
        return;
      }
      if (x.edge == null) return;
      const ways = CM.wayIn(s, F, x), open = ways.filter(m => m.res === 'open' && !m.guard); if (!open.length || open.length <= bestN) return;
      const whats = []; for (const m of open) if (whats.indexOf(m.what) < 0) whats.push(m.what);
      const lockable = w => P.lock && /coop|brooder|shed/.test(w) && !/run/.test(w), locks = whats.filter(lockable), gap = x.k === 'snake' ? 'a trap' : 'a fence or trap';
      let fix;
      if (locks.length === whats.length) fix = `lock ${andList(locks)} ($${CM.UP.lock.p}${locks.length > 1 ? ' each' : ''}), or put ${gap} in its way`;
      else {
        // is there an empty square on that way in, before what it would reach?
        const m = open.find(o => !lockable(o.what)), steps = CM.laneSteps(F, x.edge, m.lane), stop = steps.findIndex(z => z.k === m.at || z.look.indexOf(m.at) >= 0), room = steps.slice(0, stop < 0 ? steps.length : stop + 1).some(z => !F.lot[z.k]);
        fix = room ? `put ${gap} between ${CM.EDGE_N[x.edge]} and ${m.what}` : `nothing fits between ${CM.EDGE_N[x.edge]} and ${m.what}: a night watch, or a dog's kennel beside it, guards it`;
      }
      // a broken fence, a sprung trap or a broken lock on a way that is open: mending it comes first
      for (const o of open) {
        let mend = '';
        for (const z of CM.laneSteps(F, x.edge, o.lane)) { const d = CM.defence(F, z.k); if (d && d.broken && d.kind === 'trap') mend = `reset the trap ${CM.placeName(F, z.k)} ($${CM.UP.reset.p})`; else if (d && d.broken && d.kind === 'fence' && P.fence) mend = `repair the fence ${CM.placeName(F, z.k)} ($${CM.REPAIR})`; if (mend || z.k === o.at || z.look.indexOf(o.at) >= 0) break; }
        const dl = mend ? null : CM.defence(F, o.at); if (dl && dl.kind === 'lock' && dl.broken && P.lock) mend = `repair the lock on ${o.what} ($${CM.REPAIR})`;
        if (mend) { fix = mend; break; }
      }
      bestN = open.length;
      best = { warn: true, danger: true, id: `pred:${x.k}:${x.den ? 'den' : x.edge}`, threat: i, txt: `${P.n} tonight, ${x.den ? 'it knows its way in' : `${open.length} way${open.length > 1 ? 's' : ''} in open`}: ${fix}.` };
    });
    if (best || sky) return best || sky;
    const need = CM.feedNeed(F, s.t), i = th.findIndex(x => x.k === 'hunger');
    if (F.feed < need) return { warn: true, danger: true, id: 'feed', threat: i, tab: F.tripped ? null : 'market', txt: F.trip ? `Feed tonight: ${F.feed} of ${need} bags. Buy ${need - F.feed} more here before you drive home.` : !F.tripped ? `Feed tonight: ${F.feed} of ${need} bags. Drive to market for ${need - F.feed} more.` : `Feed tonight: ${F.feed} of ${need} bags. The neighbour sells ${need - F.feed} at $${CM.NEIGHBOUR_BAG} a bag with tonight's bills; skip that and ${andList(CM.hungerVictims(F, need - F.feed).map(b => b.nm)) || 'someone'} will starve.` };
    return null;
  }

  // ---------- drawing the screen ----------
  function render() {
    if (!S) return;
    U.viewOld = U.night && !!U.before;
    try { draw(); } finally { U.viewOld = false; }
    const on = U.tab === 'lot' && myTurn() ? S.st.t + ':' + (me().at || 0) : '';
    if (on && on !== U.lotSeen) homeInView();
    U.lotSeen = on;
  }
  // a new tab starts at its top; the lot, on a screen too short for all of it, starts where the first coop shows
  function toTop() { $('main').scrollTop = 0; if (U.tab === 'lot') homeInView(); }
  function homeInView() {
    const m = $('main'), H = CM.homes(me())[0], e = H && m.querySelector(`.lotbox [data-k="${H.key}"]`); if (!e) return;
    const r = e.getBoundingClientRect(), q = m.getBoundingClientRect();
    if (r.bottom > q.bottom - 6) m.scrollTop += r.bottom - q.bottom + 40; else if (r.top < q.top) m.scrollTop = 0;
  }
  function draw() {
    const s = st(), F = me(), mine = myTurn();
    document.body.classList.toggle('notmine', !mine);
    document.body.dataset.season = s.t % 4;
    const t = Math.min(s.t, s.end - 1), need = CM.feedNeed(F, s.t);
    $('top').innerHTML = `<div class="season"><span class="si">${SICON[t % 4]}</span><b>${CM.seasonName(t)}</b><small>${yearWords(s, t)}</small></div>
      <div class="stat ${F.cash < 12 ? 'low' : ''}" title="Cash"><b>$${F.cash}</b><small>cash</small></div>
      <div class="stat" title="Eggs to sell"><b>${CM.eggTotal(F)}</b><small>eggs</small></div>
      <div class="stat ${F.feed < need ? 'low' : ''}" title="Bags of feed stored, of what tonight needs"><b>${F.feed}/${need}</b><small>feed</small></div>
      ${(() => { const p = standing(s); return `<button class="stat place" data-a="standing" type="button" aria-label="Who is winning">${S.st.eternal ? `<b>$${p.w}</b><small>worth</small>` : `<b>${ORD[p.place]}</b><small>$${p.w}</small>`}</button>`; })()}
      <button class="iconbtn" data-a="pause" type="button" aria-label="Pause">⏸</button>
      <button class="iconbtn" data-a="menu" type="button" aria-label="Menu">☰</button>`;
    const th = CM.threats(s, F);
    // lean: when they do not all fit, tonight's show only their name (where it comes from is on the farm and its card)
    // tonight's first; of those, what the farm's picture does not show (a cold snap, an illness) before the animals it does
    // (since 2026-12-26: the danger the top line names has the first chip, ahead of them all)
    const dg = danger();
    const rank = x => x.when !== 'tonight' ? 0 : dg && th[dg.threat] === x ? 3 : CM.PRED[x.k] ? 1 : 2;
    const chipsOf = lean => th.map((x, i) => [x, i]).sort((a, b) => rank(b[0]) - rank(a[0])).map(([x, i], j, all) => `<button class="tchip ${x.when === 'tonight' ? 'now' : ''}" data-a="threatI" data-i="${i}" type="button">${CM.PRED[x.k] ? Draw.predator(x.k, 24) : `<span class="ti">${{ cold: '❄️', sick: '🤒', hunger: '🌾' }[x.k] || '!'}</span>`}<span>${x.when === 'tonight' && j > 0 ? '' : `<b>${esc(x.when.replace(/ seasons?$/, ''))}</b> `}${esc(x.when === 'tonight' ? (lean ? shortThreat(x).split(',')[0] : shortThreat(x)) : ({ hawk: 'Hawks', owl: 'Owls', snake: 'Snakes', fox: 'Foxes', cold: 'Cold snap' })[x.k] || shortThreat(x))}</span></button>`), chipArr = chipsOf(false), chips = chipArr.join('');
    const adv = dg || advice(), onLot = U.tab === 'lot';
    const note = window.CMGuide ? CMGuide.noteHtml() : '';
    const tap = dg ? (dg.tab ? `data-a="tab" data-tab="${dg.tab}"` : dg.threat >= 0 ? `data-a="threatI" data-i="${dg.threat}"` : '') + ' role="button" tabindex="0"'
      : adv.tab ? `data-a="tab" data-tab="${adv.tab}" role="button" tabindex="0"` : adv.bird ? `data-a="bird" data-id="${adv.bird}" role="button" tabindex="0"` : adv.tile ? `data-a="tile" data-k="${adv.tile}" role="button" tabindex="0"` : `data-a="advice" role="button" tabindex="0" aria-expanded="${!!U.advOpen}"`;
    // the top line: tonight's worst danger on every tab; with none, the hint for the lot (a first-game tip takes its place)
    const top = dg || (onLot && !note) ? `<div class="advice ${adv.warn ? 'warn' : ''}${dg ? ' danger' : ''}" ${tap}>${dg ? '⚠️' : '💡'} <span class="${U.advOpen || dg ? 'open' : ''}">${esc(adv.txt)}</span></div>` : '';
    document.body.classList.toggle('night', !!U.night); if (!U.night) U.gapH = 0;
    if (U.night) $('sub').innerHTML = `<div class="nightgap" aria-hidden="true" style="min-height:${U.gapH || 112}px"></div>`;
    else $('sub').innerHTML = `${top}${onLot ? `<div class="chips" aria-label="Threats">${chips || '<span class="calm">Nothing on the horizon</span>'}</div>` : ''}${todoRow(dg)}${note}`;
    $('sub').classList.toggle('hasnote', !!note && onLot); $('sub').classList.toggle('hasdanger', !!dg);   // (a phone, a tip and a danger together: the to-do bar waits for "Got it", so the farm keeps its size)
    fitChips(chipArr, th.filter(x => x.when === 'tonight').length > 1 ? chipsOf(true) : null);   // one thing tonight keeps its side; two or more show their names, so each is seen
    // the advice line opens on a tap only when part of it is cut off: a line that shows whole offers nothing to tap
    { const ad = document.querySelector('#sub .advice[data-a="advice"]'), sp = ad && ad.querySelector('span'); if (sp && !U.advOpen && sp.scrollHeight <= sp.clientHeight + 1) { ad.removeAttribute('data-a'); ad.removeAttribute('role'); ad.removeAttribute('tabindex'); ad.removeAttribute('aria-expanded'); } }
    const tabs = [['lot', '🏡', 'Lot'], ['flock', '🐔', 'Flock'], ['market', '🚚', F.trip ? 'Market' : 'Market'], ['fair', '🎀', 'Fair'], ['board', '📋', 'Board'], ['rivals', '👀', 'Rivals']];
    if (U.tab === 'board' && S.board !== boardSig(s)) { S.board = boardSig(s); saveNow(); }
    const news = boardNews(s, F);
    $('nav').innerHTML = tabs.map(([k, i, n]) => `<button type="button" data-a="tab" data-tab="${k}" aria-pressed="${U.tab === k}"><span>${i}</span>${n}${k === 'market' && F.trip ? '<i class="badge">!</i>' : ''}${k === 'fair' && CM.isFair(s.t) ? '<i class="badge">★</i>' : ''}${k === 'board' && news ? `<i class="badge${news === 'new' ? ' new' : ''}">${news}</i>` : ''}</button>`).join('');
    $('endbar').innerHTML = mine ? (F.trip ? `<button class="btn go endbtn" data-a="driveHome" type="button">🚚 Drive home</button>` : `<button class="btn go endbtn" data-a="end" type="button">End ${CM.seasonName(t)} ▶</button>`)
      : `<div class="waiting">${U.working != null ? esc(s.farms[U.working].name) + ' is working…' : U.night ? 'Night on the farm…' : 'The season goes on…'}</div>`;
    const body = { lot: lotTab, flock: flockTab, market: marketTab, fair: fairTab, board: boardTab, rivals: rivalsTab }[U.tab]();
    $('main').innerHTML = body;
    $('main').classList.toggle('islot', U.tab === 'lot');
    if (U.sheet) U.sheet();
  }
  // ---------- the season's to-do list: stays on screen, and ticks itself off ----------
  // S.todo = { t, items: [{ id, txt, go, done }] }: every to-do seen this season, in the order it came up. One that
  // the engine no longer lists is done, and stays, ticked, until the season ends.
  function syncTodo() {
    const s = S.st, F = s.farms[ME];
    if (!S.todo || S.todo.t !== s.t) S.todo = { t: s.t, items: [] };
    const now = CM.reminders(s, F).filter(r => !(held('contracts') && /^ct/.test(r.id))), T = S.todo;
    for (const r of now) { const x = T.items.find(y => y.id === r.id); if (x) { x.txt = r.txt; x.go = r.go; x.done = false; } else T.items.push({ id: r.id, txt: r.txt, go: r.go, done: false }); }
    T.items = T.items.filter(x => !/^ms:/.test(x.id) || now.some(r => r.id === x.id));   // one milestone line: a hint that gave way goes
    for (const x of T.items) if (!now.some(r => r.id === x.id)) { x.done = true; if (x.id === 'pets' && F.pets >= CM.PETS) x.txt = `Time with the birds: all ${CM.PETS} visits made`; }
    // what is still to do, in the engine's order (tonight's dangers, the feed, the eggs, then the rest); what is done, after
    const at = x => { const i = now.findIndex(r => r.id === x.id); return i < 0 ? 1e3 : i; }, was = T.items.slice();
    T.items.sort((a, b) => at(a) - at(b) || was.indexOf(a) - was.indexOf(b));
    return T.items;
  }
  // dg: the danger the top line already names. The bar then shows the job after it ("Then: ..."), so the same
  // danger is not said twice; the open list has every line, the danger first. A milestone that is close is no job:
  // it stands apart, under the jobs, and is not counted with them.
  function todoRow(dg) {
    if (!S || S.st.over) return '';
    const all = syncTodo(), isMs = x => /^ms:/.test(x.id), items = all.filter(x => !isMs(x)), open = items.filter(x => !x.done), done = items.length - open.length;
    const rest = dg ? open.filter(x => x.id !== dg.id) : open, said = rest.length < open.length;
    const head = rest.length ? `<b>${said ? 'Then: ' : ''}${esc(rest[0].txt)}</b>${rest.length > 1 ? `<small>+${rest.length - 1} more</small>` : ''}` : `<b>${said ? 'Nothing else to do yet' : items.length ? 'All done for now' : 'Nothing to do yet'}</b>`;
    let h = `<div class="todo"><div class="todobar"><button class="todohead" data-a="todoOpen" type="button" aria-expanded="${!!U.todoOpen}"><span class="ti">📋</span><span class="tt">${head}</span><span class="tc">${done}/${items.length} ${U.todoOpen ? '▴' : '▾'}</span></button>
      <button class="mini" data-a="morning" type="button" aria-label="This morning's report">☀️<small>Morning</small></button>${held('recent') ? '' : '<button class="mini" data-a="recent" type="button" aria-label="Just now: the last messages">🕑<small>Just now</small></button>'}</div>`;
    const nest = CM.nestN(me()), crack = nest ? CM.crackPreview(me(), nest, CM.COLLECT.all) : 0;
    const row = x => `<button class="tdi${x.done ? ' done' : ''}${isMs(x) ? ' ms' : ''}" data-a="todo" data-i="${all.indexOf(x)}" data-id="${esc(x.id)}" type="button"><span>${isMs(x) ? '🏅' : x.done ? '✓' : '○'}</span>${esc(isMs(x) ? x.txt.replace(/^\S+ Almost: /, '') : x.txt)}</button>`;
    if (U.todoOpen && all.length) h += `<div class="todolist">${items.map(row).join('')}${all.some(isMs) ? `<div class="tdsep">Nearly a milestone (a goal, not a job)</div>${all.filter(isMs).map(row).join('')}` : ''}${nest && myTurn() ? `<button class="tdi quick" data-a="collectAll" type="button"><span>🧺</span>Collect all ${nest} eggs now, one tap (${crack ? `${crack} crack` : 'none crack'}: 1 in ${CM.COLLECT.all})</button>` : ''}</div>`;
    return h + '</div>';
  }
  // a to-do line goes where it is done
  function goTodo(i) {
    const x = S.todo && S.todo.items[i]; if (!x || !x.go) return;
    const g = x.go;
    if (g.bird != null) birdSheet(g.bird);
    else if (g.tile) { U.tab = 'lot'; render(); tileSheet(g.tile); }
    else if (g.tab) { U.tab = g.tab; closeSheet(); render(); toTop(); }
    else if (g.threat != null) threatCard(g.threat);
    else if (g.pets) petsSheet();
    else if (g.collect) { if (myTurn()) Chores.eggs(g.collect); }
    else if (g.clean) { U.tab = 'lot'; render(); tileSheet(g.clean); }
    else if (g.ms) milestonesSheet();
    else if (g.deals) boardAt('farmsale');
    else if (g.family != null) familySheet(g.family);
    else if (g.farm != null) { U.tab = 'lot'; if ((me().at || 0) !== g.farm && myTurn()) act({ t: 'farm' }); else render(); }
  }
  function morningSheet() { const t = st().t; openSheet(() => `${closeBtn}<h2>${SICON[t % 4]} This morning: ${esc(CM.seasonName(t))}, year ${CM.yearOf(t)}</h2>${morningReport(t)}`); }
  function recentSheet() {
    openSheet(() => `${closeBtn}<h2>🕑 Just now</h2><p class="hint">The last ${U.recent.length || ''} messages, newest first. The whole season is in the Farm diary (menu).</p>${U.recent.length ? `<div class="recent">${U.recent.slice().reverse().map(r => `<p class="${r.warn ? 'warn' : ''}"><small>${esc(r.when)}</small> ${esc(r.txt)}</p>`).join('')}</div>` : '<p>Nothing yet this session.</p>'}<div class="row"><button class="btn" data-a="log" type="button">📖 Farm diary</button></div>`);
  }
  // the warnings take two rows at most (one on a short phone): the last ones fold into "+2 more", which lists them all
  function fitChips(arr, lean) {
    const el = document.querySelector('#sub .chips'); if (!el || arr.length < 2) return;
    const max = innerWidth < 700 || innerHeight <= 700 ? 50 : 96; let n = arr.length;
    if (el.offsetHeight > max && lean) { arr = lean; el.innerHTML = arr.join(''); }
    while (n > 1 && el.offsetHeight > max) { n--; el.innerHTML = arr.slice(0, n).join('') + `<button class="tchip more" data-a="threatI" data-all="1" type="button"><b>+${arr.length - n} more</b></button>`; }
  }
  function threatsSheet() {
    const th = CM.threats(st(), me());
    openSheet(() => `${closeBtn}<h2>What is coming</h2><div class="opts">${th.map((x, i) => `<button class="opt" data-a="threatI" data-i="${i}" type="button"><span class="oi">${CM.PRED[x.k] ? Draw.predator(x.k, 30) : ({ cold: '❄️', sick: '🤒', hunger: '🌾' })[x.k] || '!'}</span><span><b>${esc(cap(x.when))}</b><small>${esc(x.txt)}</small></span></button>`).join('')}</div>`);
  }
  function shortThreat(x) { return x.txt.replace(/^(.+?) tracks near the (.+?)(, in the half nearer the (.+))?$/, (m, a, b, c, d) => `${a}, ${b}${d ? ` (${d.replace(/^the /, '')} half)` : ''}`).replace(/ den near the (.+?): .*$/, ' den, $1').replace(' has been hunting here and will be back', ' coming back').replace(/ circling overhead$/, ', overhead'); }
  function lotTab() {
    const s = st(), F = me();
    const lot = Draw.lot(F, { season: s.t % 4, t: s.t, threats: CM.threats(s, F), selTile: U.selTile, sel: U.sel, night: U.night });
    const H = CM.homes(F);
    const two = F.farm2 && F.away;
    const tabs = two ? `<div class="farmtabs" role="group" aria-label="Your farms">${[[0, '🏡', 'Home'], [1, F.farm2.fixed != null ? '🏡' : CM.TROUBLES[F.farm2.k].i, F.farm2.nm]].map(([i, ic, nm]) => `<button type="button" data-a="farm" data-to="${i}" aria-pressed="${(F.at || 0) === i}" ${(F.at || 0) === i || !myTurn() ? 'disabled' : ''}><span>${ic}</span>${esc(nm)}</button>`).join('')}</div>` : '';
    const sale = s.deals && !F.farm2 && !held('deals') ? s.deals.list.filter(d => !d.sold).length : 0;
    const side = `<div class="side"><div class="card homes">${H.slice().sort((a, b) => a.letter < b.letter ? -1 : 1).map(x => `<button class="hrow" data-a="tile" data-k="${x.key}" type="button"><span class="hl" style="background:${Draw.homeColor(x.letter)}">${x.letter}</span><span><b>${esc(cap(x.name))}</b> <small>${x.units} of ${x.room} places${x.crowded ? ' · <em class="bad">crowded</em>' : ''}${soonLine(x)}${x.lock ? ' · 🔒' : ''}${me().lot[x.key].rats ? ` · 🐀 ${me().lot[x.key].rats}` : ''}</small></span></button><div class="who">${x.birds.map(b => `<button class="wb" data-a="bird" data-id="${b.id}" type="button" title="${esc(b.nm)}">${Draw.portrait(b, 30)}<small>${esc(b.nm)}</small></button>`).join('')}</div>`).join('')}${CM.pondHomes(F).map(x => `<button class="hrow" data-a="tile" data-k="${x.key}" type="button"><span class="hl pondl">🦆</span><span><b>${esc(cap(x.name))}</b> <small>${x.units} of ${x.room} ducks${x.mud ? ' · <em class="bad">muddy</em>' : ''}</small></span></button><div class="who">${x.birds.map(b => `<button class="wb" data-a="bird" data-id="${b.id}" type="button" title="${esc(b.nm)}">${Draw.portrait(b, 30)}<small>${esc(b.nm)}</small></button>`).join('')}</div>`).join('')}
      <div class="kv"><span>Feed</span><b>${F.feed} of ${CM.storeCap(F)} bags</b></div>${held('fert') ? `<div class="kv"><span>Fertile eggs</span><b>${CM.fertN(F) || 'none'}</b></div>` : fertPanel(F)}${held('milestones') ? '' : `<button class="btn small wide" data-a="milestones" type="button">🏅 Milestones: ${Object.keys(F.ms || {}).length} of ${Object.keys(CM.MILESTONES).length}</button>`}${sale ? `<button class="btn small wide" data-a="deals" type="button">🏚️ Run-down farms for sale: ${sale}</button>` : ''}<button class="btn small wide" data-a="petsSheet" type="button">🤲 Time with the birds: ${CM.PETS - F.pets} of ${CM.PETS} left</button>${ctrBtn()}${held('helpers') ? '' : `<button class="btn small wide" data-a="helpers" type="button">🧑‍🌾 Hired help${(F.help || []).length ? `: ${esc(F.help.map(x => x.nm).join(', '))}` : ''}</button>`}${F.owed ? `<div class="kv bad"><span>Owed on the land</span><b>$${F.owed}</b></div>` : ''}
      ${!F.strip && !held('land') ? `<button class="btn small" data-a="land" type="button" ${dis({ t: 'land' })}>Buy the back strip: 2 rows ($${CM.STRIP_P})</button>` : ''}</div></div>`;
    return `${tabs}${troubleHtml(s, F)}<div class="lotwrap"><div class="lotbox" style="--lot-r:${(z => (z.h / z.w).toFixed(3))(Draw.lotSize(F))}">${lot}</div>${side}</div>`;
  }
  // the second farm's trouble: what is left to fix, counted; once fixed, what it would sell for
  function troubleHtml(s, F) {
    if (!F.farm2 || !F.at) return '';
    const T = CM.TROUBLES[F.farm2.k], v = CM.farm2Value(s, F);
    if (F.farm2.fixed != null) return `<div class="trouble ok"><span>✓ <b>${esc(F.farm2.nm)}</b> is fixed: land $${CM.FARM2_LAND.fixed}. Sells for $${v}.</span><button class="btn small" data-a="sellFarm" type="button" ${dis({ t: 'sellFarm' })}>Sell it</button></div>`;
    const p = CM.fixProgress(s, F);
    return `<div class="trouble"><span>${T.i} <b>${esc(T.n)}</b>: ${p.have} of ${p.need} fixed. ${esc(p.txt)}</span><button class="btn small ghost" data-a="sellFarm" type="button" ${dis({ t: 'sellFarm' })}>Sell ($${v})</button></div>`;
  }
  function fertPanel(F) {
    const lots = CM.eggLots(F);
    if (!lots.length) return `<div class="kv"><span>Fertile eggs</span><b>none</b></div><small class="hint">Eggs from a coop with a grown rooster are fertile.</small>`;
    return `<div class="fert"><div class="kv"><span>Fertile eggs</span><b>${CM.fertN(F)}</b></div>${lots.map(L => `<div class="fertrow">${Draw.portrait(sampleOf(L.breed), 30)}<span>${esc(lotLine(F, L))}</span></div>`).join('')}</div>`;
  }
  // the first-game guide holds back a few buttons and panels until it points them out (guide.js)
  const held = k => !!(window.CMGuide && CMGuide.held(k));
  const dis = a => { if (!myTurn()) return 'disabled'; const w = CM.check(st(), ME, a); return w ? `disabled title="${esc(w)}"` : ''; };
  const whyNot = a => { if (!S || !myTurn()) return ''; const w = CM.check(st(), ME, a); return w ? `<small class="why">${esc(w)}</small>` : ''; };
  // Motherly hens who could take a chick now, and how many more each has room for
  const mums = F => F.birds.filter(b => CM.canMother(b));
  function wingRoom(F, hen) { for (let n = CM.MOTHER_MAX; n > 0; n--) if (!CM.motherWhy(F, hen, n)) return n; return 0; }
  // room for chicks with all the Motherly hens together: hens in one coop share its room
  function wingTotal(F) {
    const by = {}; for (const h of mums(F)) (by[h.h] = by[h.h] || []).push(h);
    let n = 0;
    for (const k in by) { const Hm = CM.homes(F).find(x => x.key === k); n += Math.min(by[k].reduce((x, h) => x + wingRoom(F, h), 0), Hm ? Math.max(0, Math.floor((Hm.room - Hm.units) * 2)) : 0); }
    return n;
  }
  // chicks in a brooder that a hen could take
  const brooderChicks = F => F.birds.filter(c => c.s === 'c' && !CM.isDuck(c) && F.lot[c.h] && F.lot[c.h].k === 'brooder');

  // ---------- growing up, families, and who buys: said before you choose ----------
  const placeN = n => { const w = Math.floor(n), q = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[n - w] || ''; return (w || !q ? w : '') + q; };
  const inS = n => CM.seasonName(Math.min(st().t + n, st().end - 1));
  // the stage on every young bird's row: what it is, and the room it takes
  function stagePill(b) { const p = CM.placeOf(b); return p < 1 ? `<i class="stage ${b.s === 'c' ? 'chick' : 'young'}">${b.s === 'c' ? '🐥 chick' : b.s === 'r' ? 'cockerel' : 'pullet'} · ${placeN(p)} place</i>` : ''; }
  // on a young bird's card: the three steps to a grown one, this season's marked
  function growLine(b) {
    if (CM.placeOf(b) >= 1) return '';
    const at = b.s === 'c' ? 0 : 1, duck = CM.isDuck(b), sx = b.s === 'c' ? b.sx : b.s;
    const step = [[duck ? 'Duckling' : 'Chick', '¼'], [duck ? 'Young duck' : sx === 'r' ? 'Cockerel' : sx === 'h' ? 'Pullet' : 'Pullet or cockerel', '½'], [sx === 'r' ? (duck ? 'Drake' : 'Rooster') : sx === 'h' ? (duck ? 'Duck, laying' : 'Hen, laying') : 'Grown', '1']];
    return `<p class="grow" aria-label="Growing up">${step.map(([n, q], i) => `<span class="${i === at ? 'on' : i < at ? 'past' : ''}"><b>${n}</b><small>${q} place · ${i === at ? 'now' : i < at ? 'was' : inS(i - at)}</small></span>`).join('')}</p>`;
  }
  // a home whose young will need more room than it has: how much, and when
  function soonLine(H) {
    const g = CM.growth(H.birds), s = st();
    for (const n of [1, 2]) if (g[n] > H.room && s.t + n < s.end && !H.crowded) return ` · <em class="soon">${placeN(g[n])} needed in ${inS(n)}</em>`;
    return g[2] > g[0] && s.t + 2 < s.end ? ` · <em class="grows">${placeN(g[2])} once grown</em>` : '';
  }
  // buttons for each family living in a home
  function familyBtns(F, H) {
    if (!myTurn()) return '';
    return H.birds.filter(h => CM.familyOf(F, h).length).map(h => { const y = CM.familyOf(F, h), c = y.filter(b => b.s === 'c').length; return `<button class="btn small wide famb" data-a="family" data-id="${h.id}" type="button">🐔🐥 ${esc(h.nm)} and her ${y.length} ${c === y.length ? `chick${c > 1 ? 's' : ''}` : 'young'}: move or sell</button>`; }).join('');
  }
  // a free square for a brood pen: away from the coops' runs if it can be
  function penSpot(F, id) {
    let best = null, bs = 99;
    for (let r = 0; r < F.H - 1; r++) for (let c = 0; c < CM.W; c++) { const k = CM.key(r, c); if (F.lot[k] || CM.check(st(), ME, { t: 'build', k: 'run', at: k }) === null && bs < 9) continue; const n = CM.near(k).filter(x => F.lot[x]).length + (CM.runOwners(F, k).length ? 9 : 0); if (n < bs) { bs = n; best = k; } }
    return best;
  }
  function familyDesk(F, h) {
    const kids = CM.familyOf(F, h), ch = kids.filter(b => b.s === 'c'), yg = kids.filter(b => b.s !== 'c'), all = [h].concat(kids), H = CM.homeOf(F, h.h);
    const g = CM.growth(H.birds), over = [1, 2].find(n => g[n] > H.room), mine = CM.growth(all), pen = CM.PEN_ROOM;
    const why = H.pen ? (g[2] > H.room ? `The pen holds them until they are grown in ${inS(yg.length ? 1 : 2)}: then settle them in a coop, or sell them.` : `They have the pen to themselves.`)
      : over ? `Why move? ${cap(H.name)} has ${H.room} places and needs ${placeN(g[over])} in ${inS(over)}, when they grow. Out of the way, they leave your layers their room.`
      : `They take ${placeN(mine[0])} places now and ${placeN(mine[2])} once grown; ${esc(H.name)} has room for them.`;
    const ids = [h.id].concat(yg.map(b => b.id));
    const to = CM.homes(F).filter(x => x.key !== H.key).map(x => { const a = { t: 'move', ids, to: x.key }; return CM.check(st(), ME, a) === null ? `<button class="btn go" data-a="famMove" data-id="${h.id}" data-to="${x.key}" type="button">Move all ${all.length} to ${esc(x.name)} <small>${x.units}/${x.room}</small></button>` : ''; }).join('');
    const spot = H.pen ? null : penSpot(F, h.id), pa = spot && { t: 'build', k: 'pen', at: spot, id: h.id };
    const penBtn = pa ? `<button class="btn${to ? '' : ' go'}" data-a="famPen" data-id="${h.id}" data-at="${spot}" type="button" ${dis(pa)}>🪺 Move all ${all.length} to a new brood pen: $${CM.BUILD.pen.p}</button><small class="hint">A brood pen holds ${pen} places, for a mother and her young only.</small>${whyNot(pa)}` : '';
    return `<div class="wing fam"><h4>🐔🐥 ${esc(h.nm)} and her ${kids.length} ${ch.length === kids.length ? `chick${ch.length > 1 ? 's' : ''}` : 'young'}</h4><p class="hint">${esc(why)}</p><div class="col">${h.br ? `<small class="why">${esc(h.nm)} is broody and won't leave her nest.</small>` : to + penBtn}
      ${yg.length ? `<button class="btn" data-a="settle" data-id="${h.id}" type="button">Settle the ${yg.length} grown young here</button>` : ''}${yg.length ? sellNowBtn(F, yg, 'famSell', `the ${yg.length} young`) : ''}${ch.length ? sellNowBtn(F, ch, 'famSell', `the ${ch.length} chick${ch.length > 1 ? 's' : ''}`) : ''}</div></div>`;
  }
  function familySheet(id) { openSheet(() => { const F = me(), h = birdById(id); return `${closeBtn}${h && CM.familyOf(F, h).length ? `<div class="who big">${[h].concat(CM.familyOf(F, h)).map(b => `<button class="wb" data-a="bird" data-id="${b.id}" type="button">${Draw.portrait(b, 44)}<small>${esc(b.nm)}</small></button>`).join('')}</div>${myTurn() && !F.trip ? familyDesk(F, h) : '<p class="hint">On your turn, at home, you can move or sell them here.</p>'}` : '<p>They have all settled in.</p>'}`; }); }
  // who takes these birds today, in a few words: "2 to Maple Farm at $6, 3 to the dealer for $8"
  function offerWords(F, bs) {
    const by = {}; for (const o of CM.offers(st(), ME, bs.map(b => b.id)).list) { const x = by[o.to] = by[o.to] || { n: 0, p: 0 }; x.n++; x.p += o.p; }
    return Object.keys(by).map(k => `${by[k].n} to ${k === 'town' ? 'townsfolk' : k === 'dealer' ? 'the dealer' : st().farms[k].name} ($${by[k].p})`).join(', ');
  }
  // sell on the spot, for sure: at market now, or by driving there first
  function sellNowBtn(F, bs, act0, what) {
    if (!myTurn() || !bs.length || bs.some(b => b.sit)) return '';
    const O = CM.offers(st(), ME, bs.map(b => b.id)), one = O.list.length === 1 && O.list[0], whoN = o => o.to === 'town' ? 'townsfolk' : o.to === 'dealer' ? 'the dealer' : st().farms[o.to].name;
    if (!F.trip && F.tripped) return `<small class="hint">You have been to market this season: sell ${bs.length > 1 ? 'them' : esc(bs[0].nm)} next season.</small>`;
    return `<button class="btn sellnow" data-a="${act0}" data-ids="${bs.map(b => b.id).join(',')}" type="button" ${F.trip ? '' : dis({ t: 'go' })}>💰 ${F.trip ? 'Sell' : 'Drive to market and sell'} ${esc(what || (one ? bs[0].nm : `all ${bs.length}`))}: $${O.total} <small>${one ? `to ${esc(whoN(one))}` : esc(offerWords(F, bs))}</small></button>`;
  }
  // who wants this bird, before you list: farms looking for one buy on the spot; the rest is a gamble, with its odds
  const ODDS = { hen: 'about 1 in 4 sell in a season', roo: 'about 1 in 10 sell in a season', chick: 'few sell', duck: 'few sell' };
  function demandWords(F, b) {
    const s = st(), d = CM.demandFor(s, ME, b), k = d.kind, one = { hen: 'a hen', roo: 'a rooster', chick: 'chicks', duck: 'a duck' }[k];
    const nms = d.farms.map(f => s.farms[f].name);
    if (d.sure.to === 'town') return `Townsfolk want ${CM.townLeft(s, F)} more chicks from you this season: $${d.sure.p} for this one.`;
    if (nms.length) return `${andList(nms)} ${nms.length > 1 ? 'are' : 'is'} looking for ${one}: $${CM.birdValue(b, s)} on the spot.`;
    return CM.stageOf(b) === 'old' ? 'Farms don\'t buy hens who have stopped laying. The dealer does.' : k === 'chick' ? `Nobody is looking for chicks${CM.townLeft(s, F) ? ' bought in from outside: the town wants ones hatched here' : ': the town has had its fill this season'}.` : `No farm is looking for ${one} this season. Listed anyway, ${ODDS[k]}; the dealer pays $${CM.dealerPrice(s, b)} now.`;
  }
  // the whole market's demand, before a bird is listed or an egg set
  function buyersCard(F) {
    const s = st(), W = CM.wantsOf(s, ME), n = CM.townLeft(s, F), word = { hen: ['hen', 'hens'], roo: ['rooster', 'roosters'], chick: ['chick', 'chicks'], duck: ['duck', 'ducks'] };
    const by = {}; for (const w of W) (by[w.f] = by[w.f] || []).push(`${w.n} ${word[w.k][w.n > 1 ? 1 : 0]}`);
    const hp = Object.values(CM.HATCH_P), cp = F.birds.filter(b => b.s === 'c' && b.fam).map(b => CM.townPrice(s, b));
    const mine = cp.length ? `yours fetch $${Math.min(...cp)}${Math.max(...cp) > Math.min(...cp) ? ` to $${Math.max(...cp)}` : ''}` : `$${CM.CHICK_P.red} (Red) to $${CM.CHICK_P.silkie} (Silkie)`;
    return `<section class="card buyers"><h3>🙋 Who's buying this season</h3><ul class="plain">
      <li>🐥 <b>Townsfolk: ${n ? `${n} chicks you hatched` : 'no more chicks this season'}</b>${n ? `, ${mine}` : ''}</li>
      ${held('fert') ? '' : `<li>🐣 <b>Farmers: ${Math.max(0, CM.HATCH_DZ - F.hdz)} dozen hatching eggs</b>, $${Math.min(...hp)} to $${Math.max(...hp)} a dozen by breed.</li>`}
      <li>🏡 ${Object.keys(by).length ? `<b>${Object.keys(by).map(f => `${esc(s.farms[f].name)}: ${esc(andList(by[f]))}`).join('; ')}</b>, full price` : 'The other farms want no birds this season.'}</li>
      <li>🚚 <b>The dealer: any bird</b>, two thirds price</li></ul></section>`;
  }
  // at market: birds you could spare, in groups, each group sold in one tap
  function sellBirdsCard(F) {
    const s = st(), done = {}, take = f => F.birds.filter(b => !done[b.id] && !b.sit && !b.pet && f(b) && (done[b.id] = 1));
    const spareR = b => { if (b.s !== 'r') return false; const r = CM.birdsIn(F, b.h).filter(x => x.s === 'r').sort((x, y) => CM.showScore(y) - CM.showScore(x) || x.id - y.id); return r.length > 1 && r[0] !== b; };
    const G = [['🐥 Chicks', take(b => b.s === 'c')], [F.birds.some(b => b.b === 'duck' && b.s === 'r') ? '🐓 Spare roosters and drakes' : '🐓 Spare roosters', take(spareR)], ['🪶 Old hens', take(b => CM.stageOf(b) === 'old')], ['🐔 Everyone else', F.birds.filter(b => !done[b.id])]];
    let h = `${buyersCard(F)}<section class="card"><h3>💰 Sell birds now</h3><p class="hint">Each goes to whoever pays most today. Tap a bird to sell just one, or list ${F.birds.length > 1 ? 'one' : 'it'} for the farms.</p>`;
    G.forEach(([n, list], i) => {
      if (!list.length) return;
      const O = CM.offers(s, ME, list.map(b => b.id)), p = {}; for (const o of O.list) p[o.id] = o;
      h += `<h4>${n}</h4>${i < 3 && list.length > 1 ? sellNowBtn(F, list, 'groupSell') : ''}<div class="birdgrid">${list.map(b => `<button class="bchip" data-a="sellAsk" data-id="${b.id}" type="button">${Draw.portrait(b, 44)}<small>${esc(b.nm)}${b.s === 'c' && b.sx ? (b.sx === 'h' ? ' ♀' : ' ♂') : ''} $${p[b.id] ? p[b.id].p : CM.dealerPrice(s, b)}${b.fs ? ' 🏷️' : ''}</small>${p[b.id] && p[b.id].to !== 'dealer' ? '<em class="wanted">wanted</em>' : ''}</button>`).join('')}</div>`;
    });
    return h + '</section>';
  }
  // hatch chicks, or keep to eggs: one switch, and nothing hatches unless you set the eggs yourself
  function hatchPlan(F) {
    return `<section class="card plan"><h3>🐣 Hatching: ${F.noh ? 'off' : 'on'}</h3><p class="hint">${F.noh ? 'Broody hens are lifted off the nest and go on laying. Nothing hatches unless you set eggs yourself.' : 'Chicks only come from eggs you set. A broody hen waits for some.'}</p><p class="hint"><b>First game: leave it off and sell eggs.</b> Hatching pays later: a chick lays her first egg two seasons on.${whyBtn('hatch')}</p><button class="btn small" data-a="plan" data-on="${F.noh ? 1 : 0}" type="button" ${dis({ t: 'plan', hatch: !!F.noh })}>${F.noh ? 'Turn hatching on' : 'No hatching: keep them laying'}</button></section>`;
  }

  // ---------- the flock: everyone by name ----------
  function birdRow(b) {
    const rec = [b.eg ? `${b.eg} eggs` : '', b.rb.length ? `${b.rb.length} ribbon${b.rb.length > 1 ? 's' : ''}` : '', b.sick ? 'poorly' : '', b.br ? (b.sit ? `sitting on ${b.sit}` : 'broody') : '', CM.motherly(b) && CM.chicksOf(me(), b).length ? `mothering ${CM.chicksOf(me(), b).length}` : ''].filter(Boolean).join(' · ');
    const sel = U.flockSel, on = sel && U.picked.indexOf(b.id) >= 0;
    return `<button class="brow${sel ? ' picking' : ''}${on ? ' on' : ''}" data-a="${sel ? 'pick' : 'bird'}" data-id="${b.id}" type="button"${sel ? ` aria-pressed="${on}"` : ''}>${sel ? `<span class="tick">${on ? '☑' : '☐'}</span>` : ''}${Draw.portrait(b, 46)}<span class="bi"><b>${esc(b.nm)}</b>${b.fs ? ' <i class="saletag">🏷️ For sale</i>' : ''} <small>${esc(CM.BREED[b.b].n)} ${esc(stageWord(b))}</small>${stagePill(b)}<span>${hearts(b.c)} ${b.q.map(q => `<i class="quirk">${esc(CM.quirkOf(q, b).n)}</i>`).join('')}</span>${rec ? `<small>${esc(rec)}</small>` : ''}</span></button>`;
  }
  function flockTab() {
    const F = me();
    U.picked = (U.picked || []).filter(id => F.birds.some(b => b.id === id));
    let h = `<div class="pad"><div class="flockhead"><h2>Your flock</h2>${myTurn() ? `<button class="btn small" data-a="flockSel" type="button" aria-pressed="${!!U.flockSel}">${U.flockSel ? 'Done' : '☑ Select'}</button>` : ''}</div>${U.flockSel ? selBar(F) : `<p class="hint">${F.birds.length} birds. Tap one to see her story, or Select to move or mark several at once.</p>`}`;
 
    h += hatchPlan(F) + animalsCard(F);
    for (const H of CM.homes(F)) h += `<section class="card"><h3><span class="hl" style="background:${Draw.homeColor(H.letter)}">${H.letter}</span> ${esc(cap(H.name))} <small>${H.units} of ${H.room} places${H.crowded ? ', crowded' : ''}${soonLine(H)}</small></h3>${familyBtns(F, H)}${H.birds.map(birdRow).join('') || '<p class="hint">Empty.</p>'}</section>`;
    for (const H of CM.pondHomes(F)) h += `<section class="card"><h3>🦆 ${esc(cap(H.name))} <small>${H.units} of ${H.room}${H.mud ? ', muddy' : ''}</small></h3>${H.birds.map(birdRow).join('') || '<p class="hint">Empty.</p>'}</section>`;
    for (const bk of CM.tilesOf(F, 'brooder')) { const bs = CM.birdsIn(F, bk); h += `<section class="card"><h3>Brooder <small>${bs.length} of ${CM.BROOD_MAX}</small></h3>${bs.map(birdRow).join('') || '<p class="hint">Empty.</p>'}</section>`; }
    if (F.graves.length) h += `<section class="card memorial"><h3>In memory <small>under the old apple tree, at the top of your lot</small></h3>${F.graves.map((g, i) => [g, i]).reverse().map(([g, i]) => graveRow(g, i)).join('')}</section>`;
    return h + '</div>';
  }

  // the barn cat and the farm dog, by name: what they do, and the pup's lessons
  function animalsCard(F) {
    if (!F.cat && !F.dog) return '';
    let h = `<section class="card animals"><h3>🐾 Farm animals</h3>`;
    if (F.cat) h += `<div class="brow">${Draw.farmAnimal('cat', 46)}<span class="bi"><b>${esc(F.cat.nm)}</b> <small>Barn cat, since ${esc(CM.when(F.cat.t || 0))}</small><small>Catches ${CM.RATS.cat} rats a night in the coops. Eats a share of the feed: a hungry cat may catch a chick.</small></span></div>`;
    if (F.dog) {
      const ok = CM.trained(F), left = CM.ANIMALS.dog.train - (F.dog.tr || 0), a = { t: 'train' };
      h += `<div class="brow">${Draw.farmAnimal('dog', 46)}<span class="bi"><b>${esc(F.dog.nm)}</b> <small>Farm dog, ${ok ? 'trained' : `a pup: ${left} lesson${left > 1 ? 's' : ''} to go`}</small><small>${ok ? 'Sleeps in the kennel and chases off the first ground predator a night that comes for the 8 squares around it, if he is fed.' : 'Untrained, he chases the hens (a heart lost a night) and guards nothing.'}</small>${!ok && myTurn() && !F.trip ? `<span class="btns"><button class="btn small go" data-a="train" type="button" ${dis(a)}>Train ${esc(F.dog.nm)} (a visit)</button></span>${whyNot(a)}` : ''}</span></div>`;
    }
    return h + '</section>';
  }
  // what to do with the birds picked in the flock list
  function selBar(F) {
    const got = F.birds.filter(b => U.picked.indexOf(b.id) >= 0), n = got.length;
    if (!n) return `<div class="selbar"><p><b>Tap birds to pick them.</b> Then move them together, or mark them for sale.</p></div>`;
    const grown = got.filter(b => b.s !== 'c'), duck = grown.length && grown.every(CM.isDuck), homes = duck ? CM.pondHomes(F) : CM.homes(F);
    const mv = grown.length && grown.every(b => CM.isDuck(b) === !!duck) ? homes.filter(H => !grown.every(b => b.h === H.key)).map(H => { const a = { t: 'move', ids: grown.map(b => b.id), to: H.key }; return `<button class="btn small" data-a="moveSel" data-to="${H.key}" type="button" ${dis(a)}>Move to ${esc(cap(H.name))} <small>${H.units}/${H.room}</small></button>`; }).join('') : '';
    const allOn = got.every(b => b.fs);
    return `<div class="selbar"><div class="seltop"><p><b>${n} picked:</b> ${esc(someNames(got.map(b => b.nm), 4))}</p><button class="btn small ghost" data-a="pickNone" type="button">Clear</button></div><div class="row">${sellNowBtn(F, got, 'pickSell')}${mv}<button class="btn small" data-a="markSel" data-on="${allOn ? 0 : 1}" type="button">🏷️ ${allOn ? 'Take off sale' : `Mark ${n} for sale`}</button></div>${mv ? whyNotMove(F, grown, homes.filter(H => !grown.every(b => b.h === H.key))) : ''}</div>`;
  }
  function whyNotMove(F, grown, homes) { const w = homes.map(H => CM.check(st(), ME, { t: 'move', ids: grown.map(b => b.id), to: H.key })).filter(Boolean); return w.length === homes.length && w.length ? `<small class="why">${esc(w[0])}</small>` : ''; }
  // ---------- a bird's card ----------
  function birdSheet(id) {
    U.sel = id;
    openSheet(() => {
      const b = birdById(id);
      if (!b) { const g = (me().graves || []).find(x => x.id === id); return g ? storyHtml(g) : `${closeBtn}<p>That bird has left the farm.</p>`; }
      const F = me(), s = st(), stage = CM.stageOf(b);
      const fam = b.fam, roo = b.s === 'r', sx = b.s === 'c' ? b.sx : b.s, his = sx === 'r' ? 'his' : sx === 'h' ? 'her' : 'its', him = sx === 'r' ? 'him' : sx === 'h' ? 'her' : 'it';
      const par = (sym, nm, br) => `<span>${sym} ${famLink(nm)}${br ? `<small>${esc(bn(br))}</small>` : ''}</span>`;
      const tree = fam && (fam.mo || fam.fa) ? `<div class="tree"><div class="gen"><span>${esc(fam.mm || '?')}</span><span>${esc(fam.mf || '?')}</span><span>${esc(fam.fm || '?')}</span><span>${esc(fam.ff || '?')}</span></div><div class="gen two">${par('♀', fam.mo, fam.mb)}${par('♂', fam.fa, fam.fb)}</div><div class="gen one"><span><b>${esc(b.nm)}</b><small>${esc(bn(b.b))}</small></span></div></div>${fam.fo ? `<p class="hint">🪺 Raised by ${famLink(fam.fo)}, who hatched ${him} from ${esc(fam.mo)}'s egg.</p>` : ''}` : `<p class="hint">${b.log.some(l => /came with the farm/.test(l[1])) ? 'Came with the farm' : 'Came from the market'}: ${his} family is a mystery. Chicks hatched here get a family tree.</p>`;
      const kin = kinOf(b), kids = kin.kids, fostered = kin.raised;
      const home = CM.homeAt(F, b.h), duck = CM.isDuck(b);
      const coops = (duck ? CM.pondHomes(F) : CM.homes(F)).filter(H => H.key !== b.h);
      let acts = '';
      if (b.br && !b.sit && (!myTurn() || F.trip)) acts += `<p class="hint nestwhy">${esc(b.nm)} is broody. ${F.trip ? 'You are at the market: drive home, then tap her to give her fertile eggs.' : 'Give her fertile eggs on your turn.'} If her nest is still empty when the incubator hatches, she adopts up to ${CM.SIT_MAX} of its chicks.</p>`;
      if (myTurn() && !F.trip) {
        acts += `<button class="btn go" data-a="pet" data-id="${b.id}" type="button" ${dis({ t: 'pet', id: b.id })}>🤲 Spend time with ${esc(b.nm)} (${CM.PETS - F.pets} left)</button>${whyNot({ t: 'pet', id: b.id })}`;
        if (b.br && !b.sit) acts += `<button class="btn" data-a="unbrood" data-id="${b.id}" type="button">🥚 Not hatching: lift her off the nest</button><small class="hint">She lays again tonight. To never be asked, turn hatching off on the Flock tab.</small>`;
        if (b.br && (b.sit || 0) < CM.SIT_MAX) acts += nestPicker(F, b);
        if (CM.familyOf(F, b).length) acts += familyDesk(F, b);
        else if ((b.m || b.fm) && F.birds.some(h => h.id === (b.m || b.fm))) acts += `<button class="btn" data-a="family" data-id="${b.m || b.fm}" type="button">🐔🐥 Move or sell the whole family</button>`;
        if (CM.motherly(b) && !duck) acts += giveDesk(F, b);
        if (b.s === 'c' && !duck && F.lot[b.h] && F.lot[b.h].k === 'brooder') acts += toMumDesk(F, b);
        if (b.s === 'c' && !duck) acts += schoolDesk(F, b);
        if (stage === 'old' && !b.pet) {
          // one pet a coop: if hers has one, say who, and offer the coops without one
          const other = F.birds.find(x => x.pet && x.h === b.h && x.id !== b.id);
          const free = other ? coops.filter(H => !F.birds.some(x => x.pet && x.h === H.key)) : [];
          const keepBtn = other ? `<p class="why">${esc(cap(CM.homeName(F, b.h)))} already has a pet, ${esc(other.nm)}: one pet keeps a coop calm. ${free.length ? `Move ${esc(b.nm)} to a coop with no pet first, then keep her:` : 'Every coop with room has a pet; sell her or process her.'}</p>${free.length ? `<div class="row">${free.map(H => `<button class="btn small" data-a="move" data-id="${b.id}" data-to="${H.key}" type="button" ${dis({ t: 'move', ids: [b.id], to: H.key })}>Move to ${esc(cap(H.name))}</button>`).join('')}</div>` : ''}`
            : `<button class="btn" data-a="keep" data-id="${b.id}" type="button">Keep her as a pet</button>`;
          // what she counts in your worth today, from the game's own sum (a copy of the game with her processed)
          const pv = CM.processValue(b), eP = window.CMTell ? CMTell.effect(S.st, ME, { t: 'process', id: b.id }) : null, counts = eP ? pv - (eP.worth[1] - eP.worth[0]) : CM.birdValue(b, st());
          const feedS = window.CMTell ? CMTell.sell(S.st, ME, b).feed : 0, dp = CM.dealerPrice(st(), b), sp = F.trip || !F.tripped ? CM.offers(st(), ME, [b.id]).total : null;
          const line = t => `<small class="tell">${esc(t)}</small>`, chg = d => d === 0 ? 'Worth stays the same' : `Worth ${d > 0 ? 'up' : 'down'} $${Math.abs(d)}`;
          const tKeep = other ? '' : line(`Cash stays the same. Worth stays the same: she counts $${counts}.${feedS ? ` She eats about $${feedS} of feed a season.` : ''}`);
          const tMark = line(b.fs ? `Nobody is buying: farms never buy a hen who has stopped laying. The dealer takes her for $${dp} if she stays unsold.` : `Nobody is buying: farms never buy a hen who has stopped laying. Unsold for two seasons, she goes to the dealer for $${dp}. Until then, cash and worth stay the same.`);
          const tSell = sp == null ? '' : line(`Cash up $${sp}. ${chg(sp - counts)}: she counts $${counts} today.`), tProc = line(`Cash up $${pv}. ${chg(pv - counts)}: she counts $${counts} today.`);
          acts += `<div class="dilemma"><p><b>${esc(b.nm)} has stopped laying</b> after ${b.eg} eggs.</p>${keepBtn}${tKeep}<small>A pet keeps her coop calm: no bossing, and the flock doesn't pine after a loss.</small><button class="btn" data-a="mark" data-id="${b.id}" type="button" aria-pressed="${!!b.fs}">${b.fs ? `🏷️ For sale at $${b.ask}: tap to take her off` : `Put her up for sale (suggested $${CM.suggestPrice(st(), b).p})`}</button>${tMark}${sellNowBtn(F, [b], 'quickSell')}${tSell}<button class="btn ghost" data-a="processAsk" data-id="${b.id}" type="button">Process her for the table: you get $${pv}</button>${tProc}</div>`;
        }
        if (b.s !== 'c' && coops.length) acts += `<div class="row"><span>Move to:</span>${coops.map(H => `<button class="btn small" data-a="move" data-id="${b.id}" data-to="${H.key}" type="button" ${dis({ t: 'move', ids: [b.id], to: H.key })}>${esc(cap(H.name))} <small>${H.units}/${H.room}</small></button>`).join('')}</div>`;
        if (F.away && F.farm2 && b.s !== 'c') acts += `<button class="btn small" data-a="haul" data-id="${b.id}" type="button" ${dis({ t: 'haul', ids: [b.id] })}>🚚 Take ${him} ${F.at ? 'home' : 'to ' + esc(F.farm2.nm)}</button>${whyNot({ t: 'haul', ids: [b.id] })}`;
        if (b.s !== 'c' && b.a >= 1 && stage !== 'old') acts += `<button class="btn ghost small" data-a="processAsk" data-id="${b.id}" type="button">Process ${him} for the table: you get $${CM.processValue(b)}</button>`;
      }
      if (myTurn() && !b.sit) acts += `<div class="whyrow">${whyBtn('sell', b.id)}${stage === 'old' && !b.pet ? whyBtn('pet') : whyBtn('hearts')}</div>`;
      if (myTurn() && !(stage === 'old' && !b.pet)) acts += `<p class="demand">${esc(demandWords(F, b))}</p>${sellNowBtn(F, [b], 'quickSell')}<button class="btn small saletog${b.fs ? ' on' : ''}" data-a="mark" data-id="${b.id}" type="button" aria-pressed="${!!b.fs}">${b.fs ? `🏷️ For sale at $${b.ask}: tap to take ${him} off` : `🏷️ Put ${him} up for sale (suggested $${CM.suggestPrice(st(), b).p})`}</button>${b.fs ? `<button class="btn small" data-a="price" data-id="${b.id}" type="button">Change the price</button>${b.lw ? `<small class="why">Nobody bought ${him} last season: the dealer takes ${him} tonight for $${CM.dealerPrice(st(), b)} unless a farm does.</small>` : ''}` : ''}`;
      const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
      let facts = '';
      if (roo && duck) {
        // a drake fathers the pond's duck eggs; he is no guard
        const sire = home ? CM.sireOf(F, home) : null, ducks = home ? CM.birdsIn(F, home).filter(x => x.s === 'h' && x.a >= 2 && x.a < CM.OLD).length : 0;
        facts += kv('Father of', b.a < 2 ? 'fertile eggs from his 2nd season' : !home ? 'no eggs here' : sire === b ? `the eggs of ${esc(CM.homeName(F, home))}'s ${ducks} duck${ducks === 1 ? '' : 's'}` : `none: ${esc(sire ? sire.nm : '?')} fathers them`);
        facts += kv('Ducklings fathered', Math.max(b.kids || 0, kids.length));
        facts += kv('Fertile duck eggs', `hatch only in the incubator, in ${CM.DUCK_HATCH} nights`);
      } else if (roo) {
        // what a rooster does: fathers a coop's eggs, and stands up to foxes and raccoons
        const L = home ? CM.homeLetter(F, home) : '', sire = home ? CM.sireOf(F, home) : null;
        const hens = home ? CM.birdsIn(F, home).filter(x => x.s === 'h' && x.a >= 2 && x.a < CM.OLD).length : 0;
        facts += kv('Father of', b.a < 2 ? 'fertile eggs from his 2nd season' : !home ? 'no eggs here' : sire === b ? `the eggs of coop ${esc(L)}'s ${hens} layer${hens === 1 ? '' : 's'}` : `none: ${esc(sire ? sire.nm : '?')} fathers coop ${esc(L)}'s eggs`);
        if (sire === b && hens) { const kinds = [...new Set(CM.birdsIn(F, home).filter(x => x.s === 'h' && x.a >= 2 && x.a < CM.OLD).map(x => bn(CM.crossOf(x.b, b.b))))]; facts += kv('His chicks will be', esc(kinds.join(', '))); }
        facts += kv('Chicks fathered', Math.max(b.kids || 0, kids.length));
        if (b.a >= 2) facts += kv('On guard', `foxes and raccoons take one bird fewer from coop ${esc(L || '?')}`);
      } else if (b.s === 'h') {
        if (b.a >= 2) {
          facts += kv('Eggs in her life', b.eg) + kv('Laying this season', `${CM.eggsOf(b, s.t % 4, false, false, -1, CM.mothering(F, b))} eggs${CM.mothering(F, b) ? ' (half: mothering)' : ''}`);
          const sire = home ? CM.sireOf(F, home) : null;
          if (b.a < CM.OLD) facts += kv('Her eggs', duck ? (sire ? `fertile, by ${esc(sire.nm)}: ducklings, in the incubator only` : 'plain (no grown drake on the pond)') : sire ? `fertile, by ${esc(sire.nm)}: ${esc(bn(CM.crossOf(b.b, sire.b)))} chicks` : 'plain (no grown rooster in her coop)');
          if (b.kids || b.raised) facts += kv(duck ? 'Ducklings' : 'Chicks', `${b.kids || 0} from her eggs${b.raised ? `, ${b.raised} raised for other hens` : ''}`);
        }
        facts += kv('Egg colour', eggWord(CM.eggCol(b.b)));
        if (b.a < CM.OLD) facts += kv('Laying seasons left', b.a < 1 ? 'starts next season' : b.a < 2 ? 'starts next season' : CM.OLD - b.a + ' seasons');
      }
      facts += kv('Fair score', CM.fairClass(b) ? CM.showScore(b) + ' + the judge\'s die' : duck ? 'ducks are not shown at the county fair' : 'too young');
      if (b.gs) facts += kv('Bloodline', `${'★'.repeat(b.gs)} show stock`);
      const B = CM.BREED[b.b];
      return `${closeBtn}<div class="bcard"><div class="bhead">${Draw.portrait(b, 120)}<div><h2>${esc(b.nm)} <button class="linkbtn" data-a="rename" data-id="${b.id}" type="button" aria-label="Rename">✎</button></h2>
        <p>${esc(B.full)} ${esc(stageWord(b))}, ${b.a} season${b.a === 1 ? '' : 's'} old${home ? `, ${esc(CM.homeName(F, home))}` : ', brooder'}</p>${growLine(b)}
        ${B.cross ? `<p class="hint">${esc(crossWords(b))}</p>` : ''}
        <p>${hearts(b.c)} ${b.c >= 4 ? 'Adores you' : b.c >= 3 ? 'Content' : b.c >= 2 ? 'Settling in' : b.c >= 1 ? 'Unsettled' : 'Miserable'}${b.miss ? ` · misses ${esc(b.miss)}` : ''}${b.sick ? ' · <b class="bad">poorly</b>' : ''}</p>${b.br ? `<p class="nowbroody">🪺 <b>Broody now</b>: ${b.sit ? `sitting on ${b.sit} eggs; they hatch tonight` : 'her nest is empty. Give her fertile eggs, or she adopts incubator chicks tonight'}. She lays nothing this season.</p>` : ''}${wingLine(F, b)}
        <p>${b.q.map(q => `<span class="quirk" title="${esc(CM.quirkOf(q, b).d)}">${esc(CM.quirkOf(q, b).n)}</span>`).join(' ')}</p></div></div>
        <div class="quirkd">${b.q.map(q => `<p><b>${esc(CM.quirkOf(q, b).n)}:</b> ${esc(CM.quirkOf(q, b).d)}</p>`).join('')}</div>
        <div class="kvs">${facts}</div>
        ${b.rb.length ? `<div class="ribrow">${b.rb.map(r => `<span title="${esc(r[1] === 'bis' ? 'Best in Show' : CM.CLASSES[r[1]].n)}, ${esc(CM.when(r[2]))}">${Draw.ribbon(r[0], 30)}</span>`).join('')}</div>` : ''}
        <div class="actions">${acts}</div>
        <h3>Family</h3>${tree}${kids.length ? `<p class="hint">${roo ? 'His' : 'Her'} ${duck ? 'ducklings' : 'chicks'}: ${famLinks(kids)}</p>` : ''}${fostered.length ? `<p class="hint">Raised for other hens: ${famLinks(fostered)}</p>` : ''}
        <h3>${cap(his)} story</h3><ul class="life">${b.log.map(([t, x]) => `<li><small>${esc(cap(CM.when(t)))}</small> ${esc(x)}</li>`).join('')}</ul></div>`;
    });
  }
  // a Motherly hen's chicks, or a chick's mother hen, in one line on the card
  function wingLine(F, b) {
    if (CM.motherly(b)) {
      const ch = CM.chicksOf(F, b), L = CM.homeAt(F, b.h) ? CM.homeLetter(F, CM.homeAt(F, b.h)) : '?';
      if (ch.length) return `<p class="mothering">🐥 <b>Mothering ${ch.length} chick${ch.length > 1 ? 's' : ''}</b>: ${ch.map(c => famLink(c.nm)).join(', ')}, with her in coop ${esc(L)}, safe from snakes and the cold. She lays half while she has chicks.</p>`;
      return b.a >= 2 ? `<p class="mothering">🐥 <b>A born mother</b>: she can raise up to ${CM.MOTHER_MAX} chicks in coop ${esc(L)}, instead of a brooder${b.sick ? ', once she is well' : ''}. Give her chicks from the brooder, or choose her when you buy chicks.</p>` : `<p class="mothering">🐥 <b>A born mother</b>: from her 2nd season she can raise chicks without a brooder.</p>`;
    }
    if (b.s === 'c' && b.m) {
      const m = F.birds.find(x => x.id === b.m); if (!m) return '';
      const L = CM.homeAt(F, b.h) ? CM.homeLetter(F, CM.homeAt(F, b.h)) : '?', it = b.sx === 'r' ? 'him' : b.sx === 'h' ? 'her' : 'it';
      return CM.guardOf(F, b) ? `<p class="mothering">🐥 Under ${famLink(m.nm)}'s wing in coop ${esc(L)}: Motherly, she keeps ${it} safe from snakes and the cold.</p>` : `<p class="mothering">🐥 With ${famLink(m.nm)}, the hen who hatched ${it}, in coop ${esc(L)}.</p>`;
    }
    return '';
  }
  // on a Motherly hen's card: give her chicks from the brooder
  function giveDesk(F, b) {
    if (b.a < 2) return '';
    const ch = brooderChicks(F), room = wingRoom(F, b);
    if (!ch.length) return `<p class="hint">🐥 No chicks in a brooder for ${esc(b.nm)} to take. Buy chicks at market and choose her, or set eggs in the incubator.</p>`;
    const all = ch.slice(0, room), btn = (ids, label) => { const a = { t: 'mother', id: b.id, ids }; return `<button class="btn small" data-a="mother" data-id="${b.id}" data-ids="${ids.join(',')}" type="button" ${dis(a)}>${label}</button>`; };
    return `<div class="wing"><h4>🐥 Give ${esc(b.nm)} chicks from the brooder</h4><p class="hint">She has room under her wing for ${room} more${room ? '' : ` (${esc(CM.motherWhy(F, b, 1) || '')})`}. They move into her coop with her; four chicks take one bird's place.</p>
      ${room ? `<div class="row">${all.length > 1 ? btn(all.map(c => c.id), `All ${all.length}`) : ''}${ch.slice(0, 8).map(c => btn([c.id], esc(c.nm))).join('')}</div>` : ''}</div>`;
  }
  // on a brooder chick's card: hand it to a Motherly hen
  function toMumDesk(F, c) {
    const list = mums(F);
    if (!list.length) return '';
    return `<div class="wing"><p class="hint">🐥 A Motherly hen can raise ${c.sx === 'r' ? 'him' : c.sx === 'h' ? 'her' : 'it'} in her coop instead, and keeps chicks safe from snakes and the cold:</p><div class="row">${list.map(h => { const a = { t: 'mother', id: h.id, ids: [c.id] }; return `<button class="btn small" data-a="mother" data-id="${h.id}" data-ids="${c.id}" type="button" ${dis(a)}>Give to ${esc(h.nm)} <small>${CM.chicksOf(F, h).length} of ${CM.MOTHER_MAX}</small></button>`; }).join('')}</div></div>`;
  }
  // an egg colour with its picture, and what it is worth: "blue (a dozen sells for $4 more)"
  function eggWord(col) {
    const E = CM.EGG_COL[col] || { n: col };
    return `<span class="eggw">${Draw.egg(14, col)} ${esc(E.n)}${CM.COLOUR_P[col] ? ` <small>(a dozen sells for $${CM.COLOUR_P[col]} more)</small>` : ''}</span>`;
  }
  // chick school, on a chick's card: what we know about this chick, and the three lessons
  function schoolDesk(F, b) {
    const have = CM.tilesOf(F, 'school').length, L = CM.SCHOOL;
    const known = b.sx ? `<p class="sexed">${b.sx === 'h' ? '♀ A pullet' : '♂ A cockerel'}${CM.BREED[b.b].sexlink ? ' (a Sex-link: you can tell by the colour)' : ''}.${b.sx === 'r' ? ` Sell him young ($${CM.birdValue(b, st())}) at market, or keep him${have && !b.les ? ': a lesson makes him a guard' : ''}.` : ` She lays from her 2nd season.`}</p>` : '<p class="hint">A chick: nobody knows yet if it is a pullet or a cockerel (about half and half).</p>';
    if (!have) return `<div class="school">${known}<p class="hint">🏫 A chick school on the lot ($${CM.BUILD.school.p}) can sex, vaccinate and teach chicks.</p></div>`;
    const btn = (what, label, lesson) => { const a = { t: 'school', what, ids: [b.id] }; if (lesson) a.lesson = lesson; return `<button class="btn small" data-a="school" data-what="${what}" data-id="${b.id}"${lesson ? ` data-lesson="${lesson}"` : ''} type="button" ${dis(a)}>${label} ($${L[what].p})</button>`; };
    const lessons = b.sx && !b.les ? `<p class="hint">A lesson ($${L.train.p}, one a bird):</p><div class="lessons">${CM.LESSON_KEYS.filter(k => CM.LESSONS[k].sx === b.sx && !CM.has(b, CM.LESSONS[k].q)).map(k => `<div class="lesson">${btn('train', esc(CM.LESSONS[k].n), k)}<small>${esc(CM.LESSONS[k].d)}</small></div>`).join('')}</div>` : '';
    return `<div class="school"><h4>🏫 Chick school</h4>${known}<div class="row">${b.sx ? '' : btn('sex', 'Vent-sex')}${b.vx ? '<span class="tag">💉 vaccinated</span>' : btn('vax', 'Vaccinate')}${b.les ? `<span class="tag">🎓 ${esc(CM.LESSONS[b.les] ? CM.LESSONS[b.les].n : 'had a lesson')}</span>` : ''}</div>${b.sx ? '' : '<small class="hint">Sex the chick first: pullets and cockerels learn different things.</small>'}${lessons}</div>`;
  }
  // chick school as one screen: every chick, ticked to pick it (all to start), and each job for the picked chicks
  // with its cost as a sum first. U.schoolSel: the ids picked (null: everyone)
  const sumCost = (n, word, p) => `${n} ${word}${n === 1 ? '' : 's'} × $${p} = $${n * p}`;
  function schoolScreen(F) {
    const all = F.birds.filter(b => b.s === 'c' && !CM.isDuck(b));
    if (!all.length) return '<p class="hint">No chicks this season. Buy chicks at market or hatch eggs, then bring them to school.</p>';
    if (!U.schoolSel) U.schoolSel = all.map(b => b.id);
    const sel = all.filter(b => U.schoolSel.indexOf(b.id) >= 0), P = CM.SCHOOL;
    const tag = b => `${b.sx ? (b.sx === 'h' ? '♀ pullet' : '♂ cockerel') : '? not sexed'}${b.vx ? ' · 💉' : ''}${b.les ? ' · 🎓 ' + esc(CM.LESSONS[b.les] ? CM.LESSONS[b.les].n : 'lesson') : ''}`;
    let h = `<div class="schoolscreen"><p class="hint">Tick the chicks, then pick a job for them all. One lesson a bird; pullets and cockerels learn different things, so sex them first.</p>
      <div class="row"><button class="btn small" data-a="schoolSel" data-v="all" type="button">Tick all ${all.length}</button><button class="btn small ghost" data-a="schoolSel" data-v="none" type="button">Untick all</button></div>
      <div class="schoollist">${all.map(b => { const on = U.schoolSel.indexOf(b.id) >= 0; return `<button class="spick${on ? ' on' : ''}" data-a="schoolPick" data-id="${b.id}" type="button" aria-pressed="${on}"><span class="box">${on ? '☑' : '☐'}</span>${Draw.portrait(b, 34)}<span><b>${esc(b.nm)}</b><small>${tag(b)}</small></span></button>`; }).join('')}</div>`;
    const job = (what, ids, label, lesson) => { const a = { t: 'school', what, ids }; if (lesson) a.lesson = lesson; return `<button class="btn small go wide" data-a="schoolDo" data-what="${what}"${lesson ? ` data-lesson="${lesson}"` : ''} type="button" ${dis(a)}>${label}</button>`; };
    const unsexed = sel.filter(b => !b.sx), unvax = sel.filter(b => !b.vx);
    h += `<h4>Sex and vaccinate <small>${sel.length} ticked</small></h4><div class="col">`;
    h += unsexed.length ? job('sex', unsexed.map(b => b.id), `Sex all: ${sumCost(unsexed.length, 'chick', P.sex.p)}`) : '<small class="hint">Every ticked chick is sexed.</small>';
    h += unvax.length ? job('vax', unvax.map(b => b.id), `Vaccinate all: ${sumCost(unvax.length, 'chick', P.vax.p)}`) : '<small class="hint">Every ticked chick is vaccinated: never ill.</small>';
    h += '</div>';
    for (const sx of ['h', 'r']) {
      const who = sel.filter(b => b.sx === sx && !b.les), word = sx === 'h' ? 'pullet' : 'cockerel';
      h += `<h4>Lessons for the ticked ${word}s <small>${who.length} without a lesson</small></h4>`;
      if (!who.length) { h += `<small class="hint">${sel.some(b => !b.sx) ? 'Sex the chicks first: then you know who is a ' + word + '.' : 'No ' + word + ' ticked needs a lesson.'}</small>`; continue; }
      h += `<div class="lessons">${CM.LESSON_KEYS.filter(k => CM.LESSONS[k].sx === sx).map(k => { const L = CM.LESSONS[k], ids = who.filter(b => !CM.has(b, L.q)).map(b => b.id); return ids.length ? `<div class="lesson">${job('train', ids, `${esc(L.n)}: ${sumCost(ids.length, word, P.train.p)}`, k)}<small>${esc(L.d)}</small></div>` : ''; }).join('')}</div>`;
    }
    return h + '</div>';
  }
  // chick school for a whole brooder at once
  function schoolAll(F, list) {
    list = list.filter(b => !CM.isDuck(b));
    if (!CM.tilesOf(F, 'school').length || !list.length) return '';
    const unsexed = list.filter(b => !b.sx).map(b => b.id), unvax = list.filter(b => !b.vx).map(b => b.id);
    const btn = (what, ids, label) => ids.length ? `<button class="btn small" data-a="school" data-what="${what}" data-ids="${ids.join(',')}" type="button" ${dis({ t: 'school', what, ids })}>${label} all: ${sumCost(ids.length, 'chick', CM.SCHOOL[what].p)}</button>` : '';
    const p = list.filter(b => b.sx === 'h').length, r = list.filter(b => b.sx === 'r').length;
    return `<div class="school"><h4>🏫 Chick school</h4><p class="hint">${p} pullet${p === 1 ? '' : 's'}, ${r} cockerel${r === 1 ? '' : 's'}${unsexed.length ? `, ${unsexed.length} not sexed yet` : ''}. Lessons are at the chick school: tap it on the lot.</p><div class="row">${btn('sex', unsexed, 'Vent-sex')}${btn('vax', unvax, 'Vaccinate')}</div></div>`;
  }
  // what a cross is, in words that fit the bird: a hen's lay, a rooster's daughters'
  function crossWords(b) {
    const B = CM.BREED[b.b], from = B.from || (B.cross.length ? `A ${B.cross.map(bn).join(' and ')} cross` : 'A cross of crosses');
    return b.s === 'r' ? `${from}. His daughters lay about ${B.lay} eggs a season; fair score ${B.show} for the breed.` : b.s === 'c' ? `${from}: ${B.d.replace(/^A [^:]*: /, '')}` : `${from}: ${B.d.replace(/^A [^:]*: /, '')}`;
  }
  // a broody hen's nest: pick which fertile eggs she sits on, and see what they will hatch into
  function nestPicker(F, b) {
    const H = CM.homeOf(F, b.h), lots = CM.eggLots(F), room = SIT => CM.SIT_MAX - (b.sit || 0);
    let h = `<div class="nest"><p class="hint">${b.sit ? `${esc(b.nm)} is sitting on ${b.sit} eggs; she has room for ${room()} more.` : `${esc(b.nm)} is broody: give her fertile eggs and they hatch tonight. Or leave her nest empty: if the incubator hatches tonight, she adopts up to ${CM.SIT_MAX} of its chicks.`} Chicks stay in coop ${esc(H ? H.letter : '?')} with her; four chicks take one bird's place (room now: ${H ? H.free : 0}).</p>`;
    if (!lots.length) return h + `<p class="hint">${CM.nestN(F) ? "Collect this morning's eggs first: the fertile ones will show here." : 'No fertile eggs today: eggs from a coop with a grown rooster are fertile.'}</p></div>`;
    for (const L of lots) {
      const ns = [...new Set([2, 4, 6, L.n].map(n => Math.min(n, L.n, room())))].filter(n => n > 0).sort((x, y) => x - y).slice(-3);
      h += `<div class="lotpick">${Draw.portrait(sampleOf(L.breed), 48)}<span><b>${esc(bn(L.breed))} chicks</b><small>${esc(lotWords(F, L))}</small></span><span class="btns">${ns.map(n => `<button class="btn small" data-a="sit" data-id="${b.id}" data-n="${n}" data-lot="${esc(L.key)}" type="button" ${dis({ t: 'sit', id: b.id, n, lot: L.key })}>${n}</button>`).join('')}</span></div>`;
    }
    return h + '</div>';
  }
  function processAsk(id) {
    const b = birdById(id); if (!b) return;
    openSheet(() => `${closeBtn}<div class="center">${Draw.portrait(b, 110)}</div><h2>Process ${esc(b.nm)}?</h2>
      <p>${esc(b.log.map(x => x[1]).slice(0, 3).join('; '))}. ${b.s === 'h' && b.eg ? `${b.eg} eggs in her life.` : ''}${b.s === 'r' && b.kids ? `Father of ${b.kids} chick${b.kids > 1 ? 's' : ''}.` : ''}${b.rb.length ? ` ${b.rb.length} ribbon${b.rb.length > 1 ? 's' : ''}.` : ''}</p>
      <p class="hint">You get $${CM.processValue(b)}. ${b.c >= 4 ? `${esc(b.nm)} follows you around the yard.` : ''}</p>
      <div class="row"><button class="btn" data-a="close" type="button">Not today</button><button class="btn bad" data-a="process" data-id="${b.id}" type="button">Process ${esc(b.nm)}</button></div>`);
  }
  // "Drive to market" with eggs still in the nest boxes: the truck would grab them in a rush, and some crack. Ask
  // first, with the number, and offer collecting by hand. True when it asked (nothing has happened yet).
  function goAsk(act0, ids) {
    const F = me(), n = CM.nestN(F), c = n && myTurn() && !F.trip && !CM.check(st(), ME, { t: 'go' }) ? CM.crackPreview(F, n, CM.COLLECT.all) : 0;
    if (!c) return false;
    const k = CM.nestKeys(F)[0];
    openSheet(() => `${closeBtn}<div class="goask"><p class="big">🧺</p><h2>${n} eggs are still in the nest boxes</h2>
      <p>Drive off now and you grab them in a rush: <b>${c} of them crack</b>, and ${n - c} go in the basket. Collect them by hand first and you can save them all.</p>
      <div class="row"><button class="btn go" data-a="goCollect" data-k="${k}" type="button">🧺 Collect them by hand first</button><button class="btn" data-a="${act0 || 'go'}" ${ids ? `data-ids="${esc(ids)}" ` : ''}data-sure="1" type="button">🚚 Drive now: ${c} crack</button></div></div>`);
    return true;
  }
  function askOldHens() {
    S.asked = S.asked || [];
    const b = undecidedOld().find(x => S.asked.indexOf(x.id) < 0);
    if (!b) return;
    S.asked.push(b.id); saveNow();
    birdSheet(b.id);
  }

  // ---------- a tile: build here, or what stands here ----------
  function tileSheet(k) {
    U.selTile = k; U.schoolSel = null;
    openSheet(() => {
      const F = me(), T = F.lot[k], [r, c] = CM.rc(k);
      const own = T && (T.k === 'coop' || T.k === 'run') && CM.homeAt(F, k), where = cap(own ? CM.placeName(F, k).replace(/^beside .*$/, T.k === 'coop' ? 'in the lot' : 'part of ' + CM.homeName(F, own)) : CM.placeName(F, k));
      void r; void c;
      const fix = (F.wet || []).indexOf(k) >= 0 ? `<div class="opts"><button class="opt" data-a="drain" data-at="${k}" type="button" ${dis({ t: 'drain', at: k })}><span class="oi">💧</span><span><b>Drain this square</b> <i>$${CM.DRAIN_P}</i><small>Nothing can be built on it, and a coop or run on it gets dirty fast. Drained, it is good ground again.</small>${whyNot({ t: 'drain', at: k })}</span></button></div>`
        : (F.bare || []).indexOf(k) >= 0 ? `<div class="opts"><button class="opt" data-a="seed" data-at="${k}" type="button" ${dis({ t: 'seed', at: k })}><span class="oi">🌱</span><span><b>Reseed this square</b> <i>$${CM.SEED_P}</i><small>Hens whose coop or run stands on it lay less. Left empty a night, it grows back by itself.</small>${whyNot({ t: 'seed', at: k })}</span></button></div>` : '';
      if (!T) {
        // moving the chicken tractor: tap where it goes
        const mv = U.tractorFrom && F.lot[U.tractorFrom] && F.lot[U.tractorFrom].tr ? { t: 'tractor', at: U.tractorFrom, to: k } : null;
        const mvBtn = mv ? `<button class="opt" data-a="tractorTo" data-at="${mv.at}" data-to="${k}" type="button" ${dis(mv)}><span class="oi">🛞</span><span><b>Move ${esc(CM.homeName(F, mv.at))} here</b> <i>free</i><small>Fresh grass: spotless again, and its birds forage (eat less feed, not in Winter).</small>${whyNot(mv)}</span></button>` : '';
        const owners = CM.runOwners(F, k);
        const opts = CM.BUILD_KEYS.map(key => {
          const B = CM.BUILD[key];
          if (key === 'run' && owners.length > 1) return owners.map(o => buildOpt(key, B, k, o, ` for coop ${CM.homeLetter(F, o)}`)).join('');
          return buildOpt(key, B, k, null, key === 'run' && owners.length ? ` for coop ${CM.homeLetter(F, owners[0])}` : '');
        }).join('');
        return `${closeBtn}<h2>${fix ? ((F.wet || []).indexOf(k) >= 0 ? 'Waterlogged ground' : 'Worn-out ground') : 'Empty ground'}</h2>${fix}<p class="hint">${esc(where)}. ${esc(hintFor(F, k))}</p><div class="whyrow">${whyBtn('build', { k: 'fence', n: 'Fence', p: CM.BUILD.fence.p })}${whyBtn('build', { k: 'run', n: 'Run', p: CM.BUILD.run.p })}</div><div class="opts">${mvBtn}${opts}</div>`;
      }
      return `${closeBtn}${fix}${buildingCard(F, k, T, where)}`;
    });
  }
  function buildOpt(key, B, k, own, extra) {
    const a = { t: 'build', k: key, at: k }; if (own) a.own = own;
    return `<button class="opt" data-a="build" data-k="${key}" data-at="${k}" ${own ? `data-own="${own}"` : ''} type="button" ${dis(a)}><span class="oi">${tileIcon(key)}</span><span><b>${esc(B.n)}${esc(extra)}</b> <i>$${B.p}</i><small>${esc(B.d)}</small>${tellA(a)}${whyNot(a)}</span></button>`;
  }
  function tileIcon(k) { return { coop: '🏠', run: '🟩', brooder: '💡', incubator: '🥚', shed: '🌾', garden: '🥬', fence: '🚧', trap: '🪤', school: '🏫', pond: '🦆', kennel: '🐕', tractor: '🛞', pen: '🪺' }[k] || ''; }
  // what crosses this square: a square at a side is the first a predator from that side steps on, and a fence there
  // guards that whole line in (a corner square guards two)
  function hintFor(F, k) {
    const [r, c] = CM.rc(k), sides = [];
    if (r === F.H - 1) sides.push('the field'); if (c === 0) sides.push('the west woods'); if (c === CM.W - 1) sides.push('the east hedge'); if (r === 0) sides.push('the road');
    if (!sides.length) return '';
    return `A predator in from ${sides.join(' or ')} steps here first: a fence here guards ${sides.length > 1 ? 'both lines' : 'that whole line'} in. A coop or run built here has no room for a fence on that side.`;
  }
  // who fathers a coop's eggs, and what its hens' eggs hatch into
  function coopEggs(F, H) {
    const roo = CM.sireOf(F, H.key);
    if (!roo) return H.birds.some(b => b.s === 'r') ? 'Its rooster is still a cockerel: from his 2nd season its eggs are fertile.' : 'No grown rooster: its eggs are plain, for eating.';
    const kinds = [...new Set(H.birds.filter(b => b.s === 'h' && b.a >= 2 && b.a < CM.OLD).map(b => `${bn(b.b)} × ${bn(roo.b)} → ${bn(CM.crossOf(b.b, roo.b))}`))];
    return `🐓 ${esc(roo.nm)} (${esc(bn(roo.b))}) fathers its eggs: they are fertile.${kinds.length ? ' ' + esc(kinds.join('; ')) + '.' : ''}`;
  }
  // the eggs waiting in a home's nest boxes, and the two ways to collect them
  function nestLine(F, k) {
    const n = CM.nestN(F, k); if (!n) return '';
    const c = CM.crackPreview(F, n, CM.COLLECT.all), mine = myTurn() && !F.trip;
    return `<div class="nestline"><p>🥚 <b>${n} egg${n > 1 ? 's' : ''} wait in the nest boxes.</b> By hand you can get every one; all at once, about 1 in ${CM.COLLECT.all} cracks (${c}). Left till tonight, they are lost.</p>${mine ? `<div class="row"><button class="btn go" data-a="eggs" data-k="${k}" type="button">🥚 Collect by hand</button><button class="btn" data-a="collectAll" type="button">Collect all (${c ? `${c} crack` : 'none crack'})</button></div>` : ''}</div>`;
  }
  // how clean a coop is, what that does, and the two ways to clean it out
  function cleanLine(F, k) {
    const T = F.lot[k]; if (!T || T.k !== 'coop' || !CM.cleanOf) return '';
    const c = CM.cleanOf(F, k), C = CM.CLEAN, mine = myTurn() && !F.trip, n = CM.dirtTonight(st(), F, k);
    const pips = [1, 2, 3, 4, 5].map(i => `<i class="${c.lvl >= i ? 'on' : c.lvl >= i - 0.5 ? 'half' : ''}"></i>`).join('');
    const eff = c.clean ? `Clean: hens lay ${Math.round((C.lay.clean - 1) * 100)}% more, birds settle a heart higher, less illness.` : c.dirty ? `Dirty: hens lay ${Math.round((1 - C.lay.dirty) * 100)}% less, birds lose a heart a night, more illness.` : `At ${C.clean} or more it helps laying and hearts; below ${C.dirty} it hurts them.`;
    const year = c.overdue ? '<b class="bad">Missed its yearly clean-out: it gets dirty twice as fast until cleaned.</b>' : c.due ? `Yearly clean-out: <b>due by the end of Fall</b>.` : 'Yearly clean-out: done this year ✓.';
    const crew = { t: 'clean', k, how: 'crew' }, self = { t: 'clean', k, how: 'self', score: 1 };
    return `<div class="cleanbar ${c.dirty ? 'dirty' : c.clean ? 'clean' : ''}"><p><b>🧹 ${esc(c.word)} (${c.lvl} of 5)</b> <span class="pips" aria-hidden="true">${pips}</span></p><p>${esc(eff)}</p><p>${year} ${c.sparkle ? 'Sparkling: no dirt tonight.' : n ? `It gets dirtier every night: about ${n} of 5 tonight${c.lvl > C.dirty ? `, so Dirty in about ${Math.max(1, Math.ceil((c.lvl - C.dirty + 0.5) / n))} season${Math.ceil((c.lvl - C.dirty + 0.5) / n) > 1 ? 's' : ''} if left` : ''}.` : ''}</p>${whyBtn('clean', k)}`
      + (mine ? `<div class="row"><button class="btn go" data-a="cleanGame" data-k="${k}" type="button" ${dis(self)}>🧹 Clean it out (free)</button><button class="btn" data-a="cleanCrew" data-k="${k}" type="button" ${dis(crew)}>Pay the crew $${C.fee}: Clean (4)</button></div>${whyNot(crew)}` : '') + '</div>';
  }
  function buildingCard(F, k, T, where) {
    const B = CM.BUILD[T.k], up = k2 => `<button class="btn" data-a="up" data-k="${k2}" data-at="${k}" type="button" ${dis({ t: 'up', k: k2, at: k })}>${esc(CM.UP[k2].n)} ($${CM.UP[k2].p})</button><small>${esc(CM.UP[k2].d)}</small>${tellA({ t: 'up', k: k2, at: k })}${whyNot({ t: 'up', k: k2, at: k })}`;
    let h = `<h2>${tileIcon(T.tr ? 'tractor' : T.pen ? 'pen' : T.k)} ${esc(T.tr ? 'Chicken tractor' : T.pen ? 'Brood pen' : B.n)}${T.k === 'coop' ? ' ' + T.L : ''}</h2><p class="hint">${esc(where)}. ${esc(T.tr ? CM.BUILD.tractor.d : T.pen ? CM.BUILD.pen.d : B.d)}</p>`;
    if (T.k === 'coop' || T.k === 'run') {
      const ck = T.k === 'coop' ? k : T.own, H = CM.homeOf(F, ck);
      h += `<p><b>${esc(cap(H.name))}:</b> ${H.units} of ${H.room} places (${H.runs.length} run${H.runs.length === 1 ? '' : 's'})${H.crowded ? ' · <b class="bad">crowded: hens lay half and lose hearts</b>' : ''}${soonLine(H)}. ${coopEggs(F, H)}</p>${familyBtns(F, H)}${nestLine(F, ck)}${cleanLine(F, ck)}`;
      h += `<div class="birdgrid">${H.birds.map(b => `<button class="bchip" data-a="bird" data-id="${b.id}" type="button">${Draw.portrait(b, 44)}<small>${esc(b.nm)}</small></button>`).join('')}</div>`;
      if (T.k === 'coop' && T.rb) h += `<p>🎀 ${T.rb} ribbon${T.rb > 1 ? 's' : ''} pinned on the door.</p>`;
      if (T.k === 'coop' && T.tr) h += `<p class="hint">🛞 A chicken tractor: flimsy, with no lock. A fence beside it, or the dog's kennel nearby, keeps predators out.${T.mv === st().t ? ' Moved to fresh grass this season.' : ''}</p>${myTurn() && !F.trip ? `<div class="row"><button class="btn go" data-a="tractorPick" data-k="${k}" type="button" ${T.mv === st().t ? 'disabled' : ''}>🛞 Move it to fresh grass</button></div>` : ''}`;
      if (T.k === 'coop' && !T.lock && !T.tr) h += `<div class="col">${up('lock')}</div>`;
      if (T.k === 'coop' && T.rats) h += `<p class="bad">🐀 ${T.rats} rat${T.rats > 1 ? 's' : ''} live${T.rats > 1 ? '' : 's'} here: they take eggs left in the nest boxes${T.rats >= CM.RATS.bag ? ', feed' : ''}${T.rats >= CM.RATS.chick ? ' and chicks' : ''}. A clean coop with the eggs collected starves them out; rat traps or a barn cat catch them.</p>`;
      if (T.k === 'coop' && !T.rtrap) h += `<div class="col">${up('rtrap')}</div>`;
      if (T.k === 'run' && !T.net) h += `<div class="col">${up('net')}</div>`;
      if (T.k === 'run' && T.net && !T.dm) h += '<p>Netted: hawks and owls can\'t reach it.</p>';
    }
    if (T.k === 'pond') {
      const H = CM.homeOf(F, k), sire = CM.sireOf(F, k);
      h += `<p><b>${esc(cap(H.name))}:</b> ${H.units} of ${H.room} ducks. ${T.mud ? '<b class="bad">Muddy: the water bill was skipped. Ducks lose a heart each night until you pay it.</b>' : `Clean water costs $${CM.POND_WATER} a season.`} ${sire ? `🦆 ${esc(sire.nm)} the drake makes its eggs fertile: set them in the incubator, they hatch in ${CM.DUCK_HATCH} nights.` : 'No grown drake: duck eggs are plain, for eating and selling.'}</p>`;
      h += `<p class="hint">Foxes come in for ducks; hawks, owls and snakes leave grown ducks alone.</p>${nestLine(F, k)}`;
      h += `<div class="birdgrid">${H.birds.map(b => `<button class="bchip" data-a="bird" data-id="${b.id}" type="button">${Draw.portrait(b, 44)}<small>${esc(b.nm)}</small></button>`).join('') || '<p class="hint">Empty. Buy ducks at the market.</p>'}</div>`;
    }
    if (T.k === 'brooder' || T.k === 'shed') { if (!T.lock) h += `<div class="col">${up('lock')}</div>`; }
    if (T.k === 'shed' && !T.rtrap) h += `<div class="col">${up('rtrap')}</div>`;
    if (T.k === 'fence') h += `<p>${T.dm ? '<b class="bad">Broken: it stops nothing until you repair it.</b>' : 'Standing: the first predator it stops breaks it.'}${T.wire ? ' A dig guard runs along its foot: nothing digs under.' : ''}</p>${!T.wire ? `<div class="col">${up('wire')}</div>` : ''}`;
    if (T.k === 'kennel') h += F.dog ? `<p>🐕 ${esc(F.dog.nm)} sleeps here${CM.trained(F) ? ' and guards the 8 squares around it (the dashed square on the lot)' : ': train him first (a visit a lesson)'}.</p>` : '<p class="hint">Empty. The travelling trader at market sells farm dog pups.</p>';
    // a broken defence: one tap mends it
    { const d = CM.defence(F, k); if (d && d.kind !== 'trap' && d.dm) h += `<div class="repair"><p><b class="bad">🔧 ${esc(cap(CM.defWords(F, k)))} is ${d.kind === 'net' ? 'torn' : d.bent ? 'bent: it holds once more, but a weasel slips through' : 'broken: it stops nothing'}.</b></p><div class="col">${up('repair')}</div></div>`; }
    if (T.k === 'brooder') { h += schoolAll(F, CM.birdsIn(F, k)); const ms = mums(F); if (ms.length) h += `<p class="hint">🐥 Or a mother instead: ${ms.map(b => `<button class="linkbtn" data-a="bird" data-id="${b.id}" type="button">${esc(b.nm)}</button> (room for ${wingRoom(F, b)})`).join(', ')} can raise chicks in ${ms.length > 1 ? 'their coops' : 'her coop'}. Tap a chick, or her, to move them.</p>`; }
    if (T.k === 'school') h += schoolScreen(F);
    if (T.k === 'brooder') h += `<div class="birdgrid">${CM.birdsIn(F, k).map(b => `<button class="bchip" data-a="bird" data-id="${b.id}" type="button">${Draw.portrait(b, 40)}<small>${esc(b.nm)}</small></button>`).join('') || '<p class="hint">Empty. Buy chicks at market or hatch eggs in an incubator.</p>'}</div>`;
    if (T.k === 'shed') h += `<p>${F.feed} bags stored (room for ${CM.storeCap(F)} across your coops and sheds).</p>`;
    if (T.k === 'trap' && !T.armed) h += `<div class="col">${up('reset')}</div>`;
    if (T.k === 'trap' && T.armed) h += '<p>Set and waiting.</p>';
    if (T.k === 'incubator') {
      const inc = T.inc || 0, cap = Math.min(CM.INC_MAX - inc, CM.brooderRoom(F) - inc), lots = CM.eggLots(F);
      h += `<p>${inc ? `${inc} eggs warming. They hatch tonight into the brooder${mums(F).length ? ' (a Motherly hen takes any the brooder has no room for)' : ''}.` : 'Empty.'} ${lots.length ? 'Pick which eggs to set: each chick gets the hen who laid its egg as its mother.' : 'No fertile eggs: eggs from a coop with a grown rooster are fertile.'}</p>`;
      if (!CM.tilesOf(F, 'brooder').length) h += mums(F).length ? `<p class="hint">No brooder: ${esc(andList(mums(F).map(b => b.nm)))} (Motherly) can take up to ${wingTotal(F)} chicks hatched here; any more go to a neighbour.</p>` : '<p class="hint bad">Chicks hatched here need a brooder, or a Motherly hen to raise them. Build a brooder first.</p>';
      for (const L of lots) {
        const ns = [...new Set([4, L.n].map(n => Math.min(n, L.n, Math.max(0, CM.INC_MAX - inc))))].filter(n => n > 0).sort((x, y) => x - y);
        h += `<div class="lotpick">${Draw.portrait(sampleOf(L.breed), 48)}<span><b>${esc(bn(L.breed))} chicks</b><small>${esc(lotWords(F, L))}</small></span><span class="btns">${ns.map(n => `<button class="btn small" data-a="inc" data-at="${k}" data-n="${n}" data-lot="${esc(L.key)}" type="button" ${dis({ t: 'inc', at: k, n, lot: L.key })}>Set ${n}</button>`).join('')}</span></div>`;
      }
      if (lots.length && cap < CM.INC_MAX - inc) h += `<small class="hint">Brooder room for ${Math.max(0, CM.brooderRoom(F))} chicks: chicks with no room go to a neighbour.</small>`;
    }
    if (T.k === 'garden') h += `<p>${st().t % 4 === 3 ? 'Under snow: no greens this Winter.' : 'Feeds 6 birds of the coop beside it each season.'}</p>`;
    h += `<div class="row"><button class="btn ghost small" data-a="clear" data-at="${k}" type="button" ${dis({ t: 'clear', at: k })}>Clear it away${T.k === 'coop' ? ' (and its runs)' : ''}</button></div>${whyNot({ t: 'clear', at: k })}`;
    return h;
  }

  // ---------- the market trip ----------
  function marketTab() {
    const s = st(), F = me(), T = F.trip, M = s.market;
    if (!T) {
      if (F.tripped) return `<div class="pad"><div class="scene market">${marketArt()}</div><h2>Market</h2><p>You have been to market this season. It opens again next season.</p>${lastTrip()}</div>`;
      const need = CM.feedNeed(F, s.t);
      return `<div class="pad"><h2>Saturday market</h2><button class="btn go big" data-a="go" type="button" ${dis({ t: 'go' })}>🚚 Drive to market</button>${CM.freeRoom(F) > 0 ? '' : `<p class="noroom">Room at home for 0 more birds. To buy a bird, build a run or a coop on the Lot before you drive: nothing can be built from the market.</p>`}${buyersCard(F)}<div class="scene market">${marketArt()}</div>${held('stall') ? '' : stallPreview(M)}<p>One trip a season. The truck carries ${CM.TRUCK} loads home: a bag of feed, a crate of 3 birds or a box of 10 chicks each.</p>
        <ul class="plain"><li>🥚 ${CM.eggTotal(F)} eggs to sell (${Math.floor(CM.eggTotal(F) / 12)} dozen at $${CM.eggPrice(s)})</li>${CM.fertN(F) && !held('fert') ? `<li>🐣 ${CM.fertN(F)} of them fertile: up to ${CM.HATCH_DZ - F.hdz} dozen sell as hatching eggs, $${Math.min(...Object.values(CM.HATCH_P))} to $${Math.max(...Object.values(CM.HATCH_P))} a dozen</li>` : ''}<li>🌾 Feed: ${F.feed} bags at home; tonight your birds eat ${need}; room to store ${CM.storeCap(F)}</li><li>🐔 Room at home for ${CM.freeRoom(F)} more bird${CM.freeRoom(F) === 1 ? '' : 's'}; room for ${CM.brooderRoom(F)} more chick${CM.brooderRoom(F) === 1 ? '' : 's'} in the brooder</li></ul>
        ${forSaleCard(F, false)}${held('prices') ? '' : priceBoard()}</div>`;
    }
    const slots = CM.slotsUsed(F);
    let h = `<div class="pad"><div class="truck">${Array.from({ length: CM.TRUCK }, (_, i) => `<span class="slot ${i < slots ? 'full' : ''}"></span>`).join('')}<small>${slots} of ${CM.TRUCK} loads · $${F.cash}</small></div>`;
    // sell eggs
    const dz = Math.floor(CM.eggTotal(F) / 12), keep = keepFertile(F), sdz = sellableDz(F);
    U.q.dz = Math.min(U.q.dz == null ? sdz : U.q.dz, dz) || sdz || dz;
    const brood = F.birds.filter(b => b.br && !b.sit);
    const last = !s.eternal && s.t === s.end - 1;
    if (last) h += `<p class="lastnote lastseason">⏳ <b>Last season.</b> Only what you hold tonight counts. A bird bought today counts about two thirds of her price, and has no time to lay it back: sell, don't buy.</p>`;
    h += usualCard(s, F);
    h += `<section class="card"><h3>🥚 Sell eggs</h3><p>${CM.eggTotal(F)} eggs (${dz} dozen). The stall takes ${M.demand} more dozen at $${CM.eggPrice(s)}${sp(arrow("egg"))}; after that $${CM.EGG_LOW}.${CM.fertN(F) ? ' Plain eggs go first, then the fertile eggs worth least for hatching.' : ''}</p>
      ${keep ? `<p class="hint">🪺 ${esc(brood.map(b => b.nm).join(' and '))} ${brood.length > 1 ? 'are' : 'is'} broody: "Sell" keeps ${keep} fertile eggs back for ${brood.length > 1 ? 'them' : 'her'} to sit on.</p>` : ''}
      ${dz ? `<div class="row">${stepper('dz', 1, dz)}<button class="btn go" data-a="sellEggs" type="button" ${dis({ t: 'sellEggs', dz: U.q.dz })}>Sell ${U.q.dz} dozen</button>${sdz && sdz !== U.q.dz ? `<button class="btn" data-a="sellAllEggs" type="button">${keep ? 'All but hers' : 'All'}: ${sdz}</button>` : ''}</div>` : `<p class="hint">${CM.eggTotal(F)} eggs left: the stall buys by the dozen.</p>`}</section>`;
    // buy feed
    const room = CM.storeCap(F) - F.feed;
    U.q.bags = Math.max(1, Math.min(U.q.bags || 1, Math.max(1, room)));
    h += `<section class="card"><h3>🌾 Feed</h3><p>$${CM.bagPrice(s)} a bag${sp(arrow("feed"))}; a bag feeds 6 birds for a season. Tonight they eat ${CM.feedNeed(F, s.t)}; you have ${F.feed}; room for ${room} more at home.</p>
      ${(() => { const short = Math.min(room, Math.max(0, CM.feedNeed(F, s.t) - F.feed)); if (!short) return `<p class="hint">✓ You have enough feed for tonight.</p>`; const a = { t: 'buy', item: 'feed', n: short }; return `<div class="row"><button class="btn go" data-a="buyFeedNeed" data-n="${short}" type="button" ${dis(a)}>Buy what tonight needs: ${short} bag${short > 1 ? 's' : ''} ($${short * CM.bagPrice(s)})</button></div>${whyNot(a)}`; })()}
      <div class="row">${stepper('bags', 1, Math.max(1, room))}<button class="btn" data-a="buyFeed" type="button" ${dis({ t: 'buy', item: 'feed', n: U.q.bags })}>Buy ${U.q.bags} ($${U.q.bags * CM.bagPrice(s)})</button></div>${whyNot({ t: 'buy', item: 'feed', n: U.q.bags })}</section>`;
    // the rest of the market, folded: each line says what is inside, and a fold stays open once opened
    const all = CM.forSale(s, ME), nSale = all.reduce((n, r) => n + (r.src === 'trader' ? r.left : 1), 0), marked = F.birds.filter(b => b.fs).length, St = M.stall && CM.STALLS[M.stall.k] ? M.stall : null;
    if (St) h += fold('stall', `${STALL_ICON[St.k]} ${esc(St.n)} <small>this season only</small>`, stallCard(s, F));
    h += fold('eggs2', `🐣 Hatching and colour eggs <small>${CM.fertN(F) ? `${CM.fertN(F)} fertile` : 'dozens that sell for more'}</small>`, hatchSale(s, F) + colourSale(s, F));
    // your listings: the other farms see them at the asking price; at the dealer, two thirds of today's price, now
    h += fold('sellb', `💰 Sell birds <small>${marked ? `${marked} listed` : 'who is buying, and what each fetches'}</small>`, forSaleCard(F, true) + sellBirdsCard(F));
    // buy birds: in tabs by kind, a picture of what is in stock on top, rows grouped by breed
    h += fold('buyb', `🐔 Buy birds <small>${nSale} for sale</small>`, birdShop(F, M));
    h += fold('pets', '🐾 Farm animals <small>a barn cat, a farm dog</small>', animalsSale(F));
    h += fold('px', '📈 Prices <small>each price, its chart and why it moved</small>', priceBoard());
    h += `<div class="row"><button class="btn small" data-a="words" type="button">📖 Market words: pullet, broody, Sex-link…</button></div>`;
    h += `<button class="btn go big" data-a="driveHome" type="button">🚚 Drive home</button></div>`;
    return last ? h.replace(/(>[^<]*?)next season/g, '$1next season (too late: this is the last season)') : h;
  }
  // a fold of the market page: closed until tapped, and it stays as the player left it
  function fold(k, head, body) { if (!body) return ''; U.fold = U.fold || {}; return `<details class="fold" data-fold="${k}"${U.fold[k] ? ' open' : ''}><summary>${head}</summary>${body}</details>`; }
  // the usual trip: sell the hatching dozens that pay more (unless a hen or an incubator waits for them), sell the
  // other eggs, buy the feed tonight needs. Worked out by playing it on a copy, so the card's numbers are the real ones.
  function usualPlan(s0) {
    let s = s0; const acts = [], c0 = s.farms[ME].cash, n = { hdz: 0, dz: 0, bags: 0 };
    const go = a => { if (CM.check(s, ME, a)) return false; s = CM.apply(s, ME, a); acts.push(a); return true; };
    const F0 = s.farms[ME], hatching = !F0.noh && (F0.birds.some(b => b.br && !b.sit) || CM.tilesOf(F0, 'incubator').length);
    if (!hatching) for (let i = 0; i < 12; i++) { const F = s.farms[ME], k = CM.HATCH_DZ - F.hdz > 0 && CM.hatchKinds(F).filter(x => x.price > CM.eggPrice(s) && x.n >= 12).sort((a, b) => b.price - a.price)[0]; if (!k || !go({ t: 'sellHatch', kind: k.kind, dz: 1 })) break; n.hdz++; }
    const sd = sellableDz(s.farms[ME]); if (sd && go({ t: 'sellEggs', dz: sd })) n.dz = sd;
    const got = s.farms[ME].cash - c0, F = s.farms[ME];
    for (let b = Math.min(CM.storeCap(F) - F.feed, Math.max(0, CM.feedNeed(F, s.t) - F.feed)); b > 0; b--) if (go({ t: 'buy', item: 'feed', n: b })) { n.bags = b; break; }
    return { acts, n, got, paid: c0 + got - s.farms[ME].cash, cash: s.farms[ME].cash, short: Math.max(0, CM.feedNeed(s.farms[ME], s.t) - s.farms[ME].feed), hatching };
  }
  function usualCard(s, F) {
    const P = usualPlan(s), n = P.n;
    if (!P.acts.length) return `<section class="card usual"><p>✓ <b>Eggs sold, feed in.</b> ${P.short ? `Still ${P.short} bag${P.short > 1 ? 's' : ''} short for tonight.` : 'Drive home when you are done.'}</p></section>`;
    const sell = [n.hdz ? `${n.hdz} hatching dozen${n.hdz > 1 ? 's' : ''}` : '', n.dz ? `${n.dz} dozen eggs` : ''].filter(Boolean), bits = [sell.length ? 'sell ' + andList(sell) : '', n.bags ? `buy ${n.bags} bag${n.bags > 1 ? 's' : ''} of feed` : ''].filter(Boolean);
    return `<section class="card usual"><h3>🧺 The usual trip</h3><p>${esc(cap(andList(bits)))}. ${P.got ? `In: $${P.got}. ` : ''}${P.paid ? `Out: $${P.paid}. ` : ''}Cash $${F.cash} → <b>$${P.cash}</b>.${P.hatching ? ' Your fertile eggs stay for hatching.' : ''}</p>
      <div class="row"><button class="btn go" data-a="usual" type="button" ${myTurn() ? '' : 'disabled'}>Do the usual</button>${whyBtn('eggs')}${n.bags ? whyBtn('feed') : ''}</div></section>`;
  }
  const WORDS = [['Pullet', 'a young hen, not laying yet. She lays from next season.'], ['Cockerel', 'a young rooster.'], ['Sexed', 'checked at the chick school: you know if a chick is a pullet or a cockerel.'], ['Sex-link', 'a Red × Barred cross. You can tell hens from roosters the day they hatch.'], ['Broody', 'a hen who wants to sit on eggs. She stops laying until they hatch or you lift her off.'], ['Barnyard mix', 'a cross of two breeds with no name. A fine layer; her eggs sell only to eat.'], ['Fertile eggs', 'eggs from a coop with a grown rooster. They can hatch, and sell for more as hatching eggs.'], ['Motherly', 'a hen who raises chicks in her own coop, with no brooder.'], ['Dealer', 'buys any bird, at two thirds of today\'s price.']];
  function wordsSheet() { openSheet(() => `${closeBtn}<h2>📖 Market words</h2>${WORDS.map(([w, d]) => `<p><b>${w}:</b> ${esc(d)}</p>`).join('')}`); }
  // ---------- info cards on the market's birds: hover (desktop), focus, or tap ⓘ (phone) ----------
  function hvBird(key) {
    const [kind, a, b] = String(key).split(':'), s = st();
    if (kind === 'L') { const G = s.farms[+a], x = G && G.birds.find(y => y.id === +b); return x ? { b: x, real: true, seller: G.name, ask: x.fs ? x.ask : null } : null; }
    if (kind === 'M') { const x = me().birds.find(y => y.id === +a); return x ? { b: x, real: true, mine: true, ask: x.fs ? x.ask : null } : null; }
    if (kind === 'T') { const it = a, br = b; return { b: { b: br, s: it === 'rooster' ? 'r' : it === 'chick' ? 'c' : 'h', a: it === 'pullet' ? 1 : it === 'chick' ? 0 : 3, lk: { col: 0, comb: it === 'rooster' ? 0 : 1, mark: 0 }, c: 1, q: [], rb: [], eg: 0 }, it, seller: 'the travelling trader', ask: CM.buyPrice(s, it, br) }; }
    return null;
  }
  function cardHtml(key) {
    const x = hvBird(key); if (!x) return '';
    const b = x.b, s = st(), B = CM.BREED[b.b], duck = CM.isDuck(b), sx = b.s === 'c' ? b.sx : b.s, roo = sx === 'r';
    const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
    let h = `<div class="hchead">${Draw.portrait(b, 48)}<div><b>${x.real ? esc(b.nm) + ' · ' : ''}${esc(B.full)}</b><small>${esc(cap(stageWord(b)))}${x.real || x.it !== 'chick' ? `, ${b.a} season${b.a === 1 ? '' : 's'} old` : ''}</small>${x.real ? `<small>${hearts(b.c)}${b.q.length ? ' ' + esc(b.q.map(q => CM.quirkOf(q, b).n).join(', ')) : ''}</small>` : ''}</div></div>`;
    if (!roo) {
      const st0 = CM.stageOf(b), when = b.s === 'c' ? 'once grown (from her 2nd season)' : st0 === 'young' ? 'from next season' : st0 === 'old' ? 'stopped' : 'now';
      h += kv('Lays', esc(when)) + kv('Eggs a season', st0 === 'old' ? 'none now' : `about ${B.lay} at ${b.s === 'c' && !b.sx ? 'best, if a pullet' : 'best'} (Winter about half)`) + kv('Egg colour', esc(eggWord(CM.eggCol(b.b)).replace(/<[^>]+>/g, '')));
    } else h += kv('Fathers', duck ? 'fertile duck eggs (incubator only)' : 'fertile eggs: chicks take after him');
    if (!duck) h += kv('Show score', b.s === 'c' ? `${B.show} + growing up` : `${CM.showScore(b)} + the judge's die`);
    h += kv('Feed', B.big ? 'one and a half shares' : CM.has(b, 'forager') ? 'half a share, outside Winter' : 'one share');
    if (!duck && !roo) { const cr = [...new Set(['red', 'barred', 'eeg'].map(r => CM.BREED[CM.crossOf(b.b, r)].n))]; h += kv('With a Red, Barred or EE rooster', esc(cr.join(', '))); }
    else if (!duck) { const cr = [...new Set(['red', 'barred', 'eeg'].map(r => CM.BREED[CM.crossOf(r, b.b)].n))]; h += kv('Chicks with Red, Barred or EE hens', esc(cr.join(', '))); }
    if (x.real && b.eg) h += kv('Eggs laid so far', b.eg);
    if (x.real && b.rb && b.rb.length) h += kv('Ribbons', b.rb.length);
    if (x.seller) h += kv('Sold by', esc(x.seller));
    const k = CM.kindOf(b), now = x.ask != null ? x.ask : CM.birdValue(b, s);
    h += kv(x.mine ? 'Your price' : 'Price', `$${now} ${arrow(k)}`);
    if (x.real) h += `<small class="hint">Today's value: $${CM.birdValue(b, s)}${x.mine ? '' : `; the ${CM.PX_N[k].toLowerCase()} price ${(s.px && s.px.why && s.px.why[k]) ? esc(s.px.why[k].replace(/^\S+ /, '')) : 'is the usual'}`}</small>`;
    h += `<p class="hint">${esc(B.d.split('. ')[0])}.</p>`;
    return h;
  }
  let cardKey = null, cardBy = null, cardTimer = null;
  function cardEl() { let c = $('hovercard'); if (!c) { c = document.createElement('div'); c.id = 'hovercard'; c.className = 'card hovercard'; c.setAttribute('role', 'tooltip'); c.hidden = true; document.body.appendChild(c); } return c; }
  function showCard(el, by) {
    clearTimeout(cardTimer);
    const key = el.dataset.hv, html = cardHtml(key); if (!html) return;
    const c = cardEl();
    if (cardKey !== key) c.innerHTML = html;
    cardKey = key; cardBy = by;
    c.hidden = false;
    const row = el.closest('.buyrow, .lrow') || el, r = row.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    const btns = row.querySelector && row.querySelector('.btns'), br = btns ? btns.getBoundingClientRect() : null;
    let w = Math.min(320, vw - 16), left = Math.max(8, Math.min(r.left, vw - w - 8));
    c.style.width = w + 'px'; c.style.left = left + 'px'; c.style.top = '0px';
    const ch = c.offsetHeight;
    let top = r.bottom + 6;
    if (top + ch > vh - 8) top = r.top - ch - 6;
    if (top < 8) { top = Math.max(8, Math.min(vh - ch - 8, r.top)); if (br && left + w > br.left - 6) { w = Math.max(160, br.left - 6 - left); c.style.width = w + 'px'; } }
    c.style.top = top + 'px';
  }
  function hideCard() { clearTimeout(cardTimer); const c = $('hovercard'); if (c && !c.hidden) c.hidden = true; cardKey = null; cardBy = null; }
  function toggleCard(el) { if (cardKey === el.dataset.hv && cardBy === 'tap') hideCard(); else showCard(el, 'tap'); }
  const canHover = () => window.matchMedia && matchMedia('(hover: hover)').matches;
  document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('[data-hv]'); if (el && canHover()) showCard(el, 'hover'); });
  document.addEventListener('mouseout', e => { const el = e.target.closest && e.target.closest('[data-hv]'); if (!el || cardBy === 'tap') return; const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-hv]'); if (to) return; clearTimeout(cardTimer); cardTimer = setTimeout(hideCard, 160); });
  document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-hv]'); if (el) showCard(el, 'focus'); });
  document.addEventListener('focusout', e => { const el = e.target.closest && e.target.closest('[data-hv]'); if (el && cardBy === 'focus') { clearTimeout(cardTimer); cardTimer = setTimeout(hideCard, 160); } });
  // ---------- the price board: today's prices, a line chart of the last seasons each, and why they moved ----------
  const PX_ICON = { egg: '🥚', colour: '🩵', duckegg: '🦆', feed: '🌾', hen: '🐔', roo: '🐓', chick: '🐥', duck: '🦆' };
  const PX_UNIT = { egg: 'a dozen', colour: 'a dozen', duckegg: 'a dozen', feed: 'a bag', hen: 'a Barred hen', roo: 'a Barred rooster', chick: 'a pullet chick', duck: 'a Pekin duck' };
  function chart(vals, w, h, big, ts) {
    const n = vals.length, lo = Math.min(...vals), hi = Math.max(...vals), pad = big ? 22 : 3, span = Math.max(1, hi - lo);
    const X = i => pad + (n < 2 ? (w - 2 * pad) / 2 : i * (w - 2 * pad - (big ? 0 : 0)) / (n - 1)), Y = v => h - (big ? 18 : 3) - (v - lo) / span * (h - (big ? 30 : 6));
    const pts = vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    let g = `<polyline points="${pts}" fill="none" stroke="#5b8c32" stroke-width="${big ? 2.5 : 2}" stroke-linejoin="round" stroke-linecap="round"/>`;
    g += `<circle cx="${X(n - 1).toFixed(1)}" cy="${Y(vals[n - 1]).toFixed(1)}" r="${big ? 4 : 2.5}" fill="#b5452b"/>`;
    if (big) {
      g = `<line x1="${pad}" x2="${w - pad}" y1="${Y(lo)}" y2="${Y(lo)}" stroke="#e2cf9f"/><line x1="${pad}" x2="${w - pad}" y1="${Y(hi)}" y2="${Y(hi)}" stroke="#e2cf9f" stroke-dasharray="3 3"/>` + g;
      g += `<text x="2" y="${Y(hi) + 4}" font-size="10" fill="#7a6446">$${hi}</text><text x="2" y="${Y(lo) + 4}" font-size="10" fill="#7a6446">$${lo}</text>`;
      g += vals.map((v, i) => `<text x="${X(i)}" y="${h - 4}" font-size="9" text-anchor="middle" fill="#7a6446">${ts ? esc(ts[i]) : ''}</text>`).join('');
    }
    return `<svg class="${big ? 'big' : 'spark'}" viewBox="0 0 ${w} ${h}" ${big ? 'width="100%"' : `width="${w}" height="${h}"`} role="img" aria-label="price chart">${g}</svg>`;
  }
  function priceBoard() {
    const s = st(), P = s.px; if (!P || !P.hist || !P.hist.length) return '';
    const H = P.hist.slice(-8), ts = H.map(e => `${'SpSuAuWi'.substr((e.t % 4) * 2, 2)}${CM.yearOf(e.t)}`);
    const rows = CM.PX_KEYS.map(k => {
      const vals = H.map(e => e[k]), now = vals[vals.length - 1], why = (P.why || {})[k] || 'The usual price: no season of trading yet.';
      return `<details class="prow" data-k="${k}"><summary><span class="pn">${PX_ICON[k]} ${esc(CM.PX_N[k])}</span>${chart(vals, 70, 24, false)}<span class="pp"><b>$${now}</b> ${arrow(k, now) || "–"}</span></summary><p class="pw">${esc(why)}</p>${chart(vals, 300, 110, true, ts)}<small class="hint">$${now} ${PX_UNIT[k]} today; the last ${vals.length} season${vals.length > 1 ? 's' : ''}.</small></details>`;
    }).join('');
    return `<section class="card priceboard"><h3>📈 Prices <small>tap one for its chart</small></h3><p class="hint">Prices move with what all the farms sold, listed and bought last season: a glut of eggs brings the egg price down, roosters nobody buys get cheaper.</p>${rows}</section>`;
  }
  // your birds up for sale: asking price, the suggested price and its working, warnings, change or take off sale
  function forSaleCard(F, atMarket) {
    const s = st(), marked = F.birds.filter(b => b.fs);
    if (!marked.length) return '';
    const dealer = marked.reduce((n, b) => n + CM.dealerPrice(s, b), 0), O = CM.offers(s, ME, marked.map(b => b.id)), a = { t: atMarket ? 'sellBest' : 'mark', ids: marked.map(b => b.id) };
    void dealer;
    let h = `<section class="card forsale"><h3>🏷️ Your birds for sale <small>${marked.length} listed</small></h3><p class="hint">The other farms see them on their trips, at your price. Unsold two nights running: the dealer collects them at his price.</p>`;
    for (const b of marked) {
      const sp = CM.suggestPrice(s, b);
      h += `<div class="lrow${b.lw ? ' warned' : ''}"><span class="hv" data-hv="M:${b.id}">${Draw.portrait(b, 40)}<span class="bname"><b>${esc(b.nm)}</b><small>asking <b>$${b.ask}</b> · suggested ${esc(sp.why)}</small>${b.lw ? `<small class="bad">⚠ Nobody bought ${himOf(b)} last season: the dealer takes ${himOf(b)} tonight for $${CM.dealerPrice(s, b)} if no farm does.</small>` : ''}</span></span><span class="btns"><button class="btn small" data-a="price" data-id="${b.id}" type="button">Price</button><button class="btn small ghost" data-a="mark" data-id="${b.id}" type="button">Take off</button></span></div>`;
    }
    if (atMarket) h += `<div class="row"><button class="btn" data-a="sellMarked" type="button" ${dis(a)}>Sell all ${marked.length} now: $${O.total}</button></div><small class="hint">${esc(offerWords(F, marked))}</small>${whyNot(a)}`;
    return h + '</section>';
  }
  const heOf = b => (b.s === 'c' ? b.sx : b.s) === 'r' ? 'he' : (b.s === 'c' ? b.sx : b.s) === 'h' ? 'she' : 'it';
  const himOf = b => ({ he: 'him', she: 'her', it: 'it' })[heOf(b)];
  // the price picker: the suggested price and its working, then a few steps either side
  function priceSheet(id) {
    openSheet(() => {
      const b = birdById(id); if (!b) return `${closeBtn}<p>That bird has left the farm.</p>`;
      const s = st(), sp = CM.suggestPrice(s, b), cur = b.fs ? b.ask : sp.p;
      const opts = [...new Set([Math.max(1, sp.p - 2), Math.max(1, sp.p - 1), sp.p, sp.p + 1, sp.p + 2, sp.p + 4])];
      return `${closeBtn}<h2>🏷️ Sell ${esc(b.nm)}</h2><div class="bhead">${Draw.portrait(b, 72)}<div><p><b>Suggested: $${sp.p}</b></p><p class="hint">${esc(sp.why)}.</p></div></div>
        <p>${b.fs ? `Asking $${cur} now.` : ''} Pick a price: the other farms buy if it is fair for what they need. The dealer pays only $${CM.dealerPrice(s, b)} on the spot.</p>
        <div class="row prices">${opts.map(p => `<button class="btn small${p === cur && b.fs ? ' on' : ''}${p === sp.p ? ' go' : ''}" data-a="setPrice" data-id="${b.id}" data-p="${p}" type="button">$${p}${p === sp.p ? ' (suggested)' : ''}</button>`).join('')}</div>
        ${b.lw ? `<p class="bad">⚠ Nobody bought ${himOf(b)} last season. If no farm buys ${himOf(b)} this season, the dealer takes ${himOf(b)} tonight for $${CM.dealerPrice(s, b)}.</p>` : ''}
        ${b.fs ? `<div class="row"><button class="btn ghost" data-a="mark" data-id="${b.id}" type="button">Take ${himOf(b)} off sale</button></div>` : ''}`;
    });
  }
  // the market's birds, in tabs. U.btab: the tab picked (kept for the trip)
  const BTABS = [
    { k: 'hens', n: 'Hens', icon: '🐔', its: ['pullet', 'hen'], duck: false },
    { k: 'roosters', n: 'Roosters', icon: '🐓', its: ['rooster'], duck: false },
    { k: 'chicks', n: 'Chicks', icon: '🐥', its: ['chick'], duck: false },
    { k: 'ducks', n: 'Ducks', icon: '🦆', its: ['hen', 'pullet', 'rooster', 'chick'], duck: true }];
  // a breed in one line (the whole description is a tap away)
  const BTAG = { red: 'Great layer of brown eggs; plain at the fair', barred: 'Good layer, handsome bird', silkie: 'Few eggs, but the judges love them', leghorn: 'Top layer of white eggs; flighty',
    eeg: 'Blue eggs that sell for more', marans: 'Dark chocolate eggs, the dearest', orpington: 'Big and calm; often broody', duck: 'Big duck eggs that sell high; lives at a pond' };
  const BNOTE = { hens: 'Pullets start laying next season; laying hens lay now.', roosters: "A rooster makes his coop's eggs fertile, and the chicks take after him.",
    chicks: 'Chicks grow up in a brooder, or under a Motherly hen.' };
  function birdShop(F, M) {
    const s = st(), all = CM.forSale(s, ME);
    const inTab = T => all.filter(r => r.cat === T.k);
    const count = {}; for (const T of BTABS) count[T.k] = inTab(T).reduce((n, r) => n + (r.src === 'trader' ? r.left : 1), 0);
    if (!BTABS.some(T => T.k === U.btab)) U.btab = (BTABS.find(T => count[T.k]) || BTABS[0]).k;
    const T = BTABS.find(x => x.k === U.btab), rows = inTab(T);
    const ms = mums(F), wing = wingTotal(F), gr = CM.freeRoom(F), cr = CM.brooderRoom(F);
    let h = `<section class="card birds"><h3>🐣 Birds</h3><p class="hint">The other farms' birds for sale, and the travelling trader's. Room at home for ${gr} grown bird${gr === 1 ? '' : 's'} and ${cr} chick${cr === 1 ? '' : 's'} in the brooder${wing ? `, and ${wing} more with ${ms.length > 1 ? 'your Motherly hens' : esc(ms[0].nm)}` : ''}. ${canHover() ? 'Hover or tap ⓘ' : 'Tap ⓘ'} for a bird's details.</p>`;
    const yr = Math.floor(gr / CM.PLACE.young);
    h += `<p class="chickroom${yr < 1 ? ' why' : ''}">🐥 Chicks sleep in the brooder tonight, then move to a coop as young birds, ½ a place each. Your coops have ${placeN(gr)} place${gr > 1 ? 's' : ''} free, so ${yr} of them fit tonight.</p>`;
    h += `<div class="btabs" role="tablist">${BTABS.map(x => `<button class="btab${x === T ? ' on' : ''}" role="tab" aria-selected="${x === T}" data-a="btab" data-btab="${x.k}" type="button"><span>${x.icon} ${x.n}</span><em>${count[x.k] ? count[x.k] + ' for sale' : 'none today'}</em></button>`).join('')}</div>`;
    // the picture: the birds for sale in this tab (each one hoverable)
    const pic = [];
    for (const r of rows) {
      if (r.src === 'trader') { const sx = r.it === 'rooster' ? 'r' : r.it === 'chick' ? 'c' : 'h'; for (let i = 0; i < Math.min(r.left, 2); i++) pic.push({ b: r.br, s: sx, hv: `T:${r.it}:${r.br}` }); }
      else pic.push(Object.assign({}, r.b, { hv: `L:${r.src}:${r.id}` }));
    }
    const svg = Draw.marketScene(T.k, pic);
    h += `<div class="bpic" data-breeds="${esc((svg.match(/data-breeds="([^"]*)"/) || ['', ''])[1])}">${svg}</div>`;
    const note = T.duck ? `Ducks live at a pond${CM.ponds(F).length ? `, with room for ${CM.pondRoom(F)} more at yours` : ', so build one first'}. Ducklings start in the brooder. Only the travelling trader brings ducks from outside.` : BNOTE[T.k];
    h += `<p class="hint">${esc(note)}</p>`;
    if (T.k === 'chicks') h += chickToChooser(F);
    const gap = M.gap && M.gap[T.k], farmRows = rows.filter(r => r.src !== 'trader'), trader = rows.filter(r => r.src === 'trader');
    if (!T.duck) h += `<p class="gapnote">${farmRows.length ? `${farmRows.length} from the other farms.` : `No farm is selling ${T.n.toLowerCase()} this season.`} ${gap && trader.length ? 'The travelling trader brought some to fill the gap.' : gap ? '' : 'The trader leaves them to the farms.'}</p>`;
    if (!rows.length) return h + `<p><b>No ${T.n.toLowerCase()} for sale today.</b> The farms list birds as the season goes, and the trader comes again next season.</p></section>`;
    if (farmRows.length) h += `<div class="bgroup farms"><h4>From the farms</h4>${farmRows.map(r => listRow(F, r)).join('')}</div>`;
    const by = {}; for (const x of trader) (by[x.br] = by[x.br] || []).push(x);
    if (trader.length) h += '<h4 class="fromtrader">From the travelling trader</h4>';
    for (const br of Object.keys(by)) {
      h += `<div class="bgroup" data-breed="${br}"><details class="bhead"><summary><b>${esc(CM.BREED[br].full)}</b><small>${esc(BTAG[br] || CM.BREED[br].d.split('.')[0])}</small></summary><p class="hint">${esc(CM.BREED[br].d)}</p></details>`;
      for (const x of by[br]) h += buyRow(F, x);
      h += '</div>';
    }
    return h + '</section>';
  }
  // today's price against last season's: an arrow and the change
  const sp = x => x ? ' ' + x : '';
  function arrow(k, now) {
    const h = st().px && st().px.hist, prev = h && h.length > 1 ? h[h.length - 2][k] : null, cur = now != null ? now : h && h.length ? h[h.length - 1][k] : null;
    if (prev == null || cur == null) return '';
    const d = cur - prev;
    return d > 0 ? `<span class="arr up" title="up $${d} on last season">▲$${d}</span>` : d < 0 ? `<span class="arr down" title="down $${-d} on last season">▼$${-d}</span>` : '';
  }
  const kindKey = b => CM.kindOf(b);
  // a bird that takes tonight's feed over what the truck and the store hold: said on its row, before the buy
  function bagMore(a) {
    if (!S || !myTurn() || !me().trip || CM.check(st(), ME, a)) return '';
    try {
      const t = st().t, home = CM.apply(st(), ME, { t: 'back' }).farms[ME], with1 = CM.apply(CM.apply(st(), ME, a), ME, { t: 'back' }).farms[ME];
      const n0 = CM.feedNeed(home, t), n1 = CM.feedNeed(with1, t);
      return n1 > n0 && n1 > with1.feed ? `<small class="bagmore">+${n1 - n0} bag${n1 - n0 > 1 ? 's' : ''} of feed tonight: you would have ${with1.feed} of ${n1}.</small>` : '';
    } catch (e) { return ''; }
  }
  // a bird another farm is selling
  function listRow(F, r) {
    const b = r.b, to = b.s === 'c' && !CM.isDuck(b) ? chickTo(F) : null, a = { t: 'buyBird', from: r.src, id: r.id }; if (to) a.to = to.id;
    const val = CM.birdValue(b, st()), deal = r.p < val ? 'below today\'s price' : r.p > val ? 'above today\'s price' : 'today\'s price';
    return `<div class="buyrow" data-seller="${r.src}" data-breed="${b.b}" data-id="${b.id}"><span class="hv" data-hv="L:${r.src}:${b.id}">${Draw.portrait(b, 40)}<span class="bname"><b>${esc(b.nm)}</b><small>${esc(r.seller)} · ${esc(CM.BREED[b.b].n)} ${esc(stageWord(b))}, ${b.a} season${b.a === 1 ? '' : 's'}${b.q.length ? ' · ' + esc(b.q.map(q => CM.quirkOf(q, b).n).join(', ')) : ''}</small><small>$${r.p} (${deal}, $${val})${sp(arrow(kindKey(b)))}</small><small class="tell">Counts $${val} of the $${r.p} in your worth today.</small>${bagMore(a)}</span></span><span class="btns"><button class="info" data-a="info" data-hv="L:${r.src}:${b.id}" type="button" aria-label="About ${esc(b.nm)}">ⓘ</button><button class="btn small go" data-a="buyBird" data-from="${r.src}" data-id="${b.id}"${to ? ` data-to="${to.id}"` : ''} type="button" ${dis(a)}>Buy $${r.p}</button></span></div>`;
  }
  function buyRow(F, x) {
    const { it, br, left } = x, duck = br === 'duck', to = it === 'chick' && !duck ? chickTo(F) : null;
    const a = { t: 'buy', item: it, breed: br, n: 1 }; if (to) a.to = to.id;
    const what = duck ? { pullet: ['Young duck', 'lays next season'], hen: ['Laying duck', 'lays now'], rooster: ['Drake', 'fertile duck eggs; no guard'], chick: ['Duckling', 'needs a brooder'] }[it]
      : { pullet: ['Pullet', 'lays next season'], hen: ['Laying hen', 'lays now'], rooster: ['Rooster', 'fertile eggs'], chick: ['Chick', to ? `for ${to.nm} to raise` : 'needs a brooder or a mother'] }[it];
    const sample = { b: br, s: it === 'rooster' ? 'r' : it === 'chick' ? 'c' : 'h', lk: { col: 0, comb: it === 'rooster' ? 0 : 1, mark: 0 }, c: 2, q: [] };
    const p = CM.buyPrice(st(), it, br), hv = `T:${it}:${br}`;
    return `<div class="buyrow" data-seller="trader" data-breed="${br}"><span class="hv" data-hv="${hv}">${Draw.portrait(sample, 40)}<span class="bname"><b>${what[0]}</b><small>$${p} each · ${left} left · ${esc(what[1])}</small><small>the travelling trader</small>${bagMore(Object.assign({}, a, { n: 1 }))}</span></span><span class="btns"><button class="info" data-a="info" data-hv="${hv}" type="button" aria-label="About the ${esc(CM.BREED[br].n)} ${esc(what[0].toLowerCase())}">ⓘ</button>${[...new Set([1, Math.min(3, left)])].filter(n => n > 0).map(n => `<button class="btn small" data-a="buy" data-item="${it}" data-breed="${br}" data-n="${n}"${to ? ` data-to="${to.id}"` : ''} type="button" ${dis(Object.assign({}, a, { n }))}>+${n}</button>`).join('')}</span></div>${(() => { if (!window.CMTell) return ''; const x = CMTell.buy(S.st, ME, it, br, p); return `<div class="buytell"><small class="tell">${esc(CMTell.buyWords(x))}</small>${whyBtn('buy', x)}</div>`; })()}`;
  }
  // where bought chicks go: the brooder, or under a Motherly hen's wing (U.chickTo: her id, or null for the brooder)
  function chickTo(F) { const h = U.chickTo != null ? F.birds.find(b => b.id === U.chickTo) : null; if (!h || !CM.canMother(h)) { U.chickTo = null; return null; } return h; }
  function chickToChooser(F) {
    const list = mums(F); if (!list.length) return '';
    const to = chickTo(F), bk = CM.tilesOf(F, 'brooder').length;
    return `<div class="chickto"><p><b>Bought chicks go to:</b></p><div class="row"><button class="btn small ${!to ? 'on' : ''}" data-a="chickTo" data-id="" type="button" aria-pressed="${!to}">💡 ${bk ? `The brooder (room for ${CM.brooderRoom(F)})` : 'A brooder (you have none)'}</button>${list.map(h => `<button class="btn small ${to === h ? 'on' : ''}" data-a="chickTo" data-id="${h.id}" type="button" aria-pressed="${to === h}">🐔 ${esc(h.nm)} <small>room for ${wingRoom(F, h)}</small></button>`).join('')}</div>
      <small class="hint">${to ? `${esc(to.nm)} raises them in coop ${esc(CM.homeLetter(F, to.h))}: no brooder needed, a heart happier, safe from snakes and the cold. She lays half while she has chicks.` : 'A Motherly hen can raise up to ' + CM.MOTHER_MAX + ' chicks in her coop instead of a brooder.'}</small></div>`;
  }
  // fertile eggs sold to other farmers for hatching, a dozen of one kind at a time
  function hatchSale(s, F) {
    const kinds = CM.hatchKinds(F), left = Math.max(0, CM.HATCH_DZ - F.hdz), eat = CM.eggPrice(s);
    const prices = Object.keys(CM.HATCH_P).map(k => `${bn(k)} $${CM.HATCH_P[k]}`).join(', ');
    let h = `<section class="card"><h3>🐣 Hatching eggs</h3><p>Farmers pay more for fertile eggs to hatch. ${left ? `The stall wants <b>${left} more dozen</b> from you this season` : '<b>The stall has all the hatching eggs it wants from you this season</b>: more go'} at these prices${left ? '; after that they go' : ''} as eating eggs ($${eat}).</p><p class="hint">A dozen, by the chicks they hatch into: ${esc(prices)}. Barnyard mix sells only to eat.</p>`;
    if (!kinds.length) return h + '<p class="hint">No fertile eggs today: they come from a coop with a grown rooster.</p></section>';
    for (const x of kinds) {
      const a = { t: 'sellHatch', kind: x.kind, dz: 1 }, dz = Math.floor(x.n / 12);
      h += `<div class="lotpick">${Draw.portrait(sampleOf(x.kind), 48)}<span><b>${esc(bn(x.kind))} chicks: ${x.n} eggs</b><small>${x.price ? `${dz ? dz + ' dozen' : 'not a full dozen'} · $${left ? x.price : eat} a dozen${left ? '' : ' (as eating eggs)'}` : 'Eating eggs only'}</small></span>${x.price && dz ? `<span class="btns"><button class="btn small go" data-a="sellHatch" data-kind="${x.kind}" type="button" ${dis(a)}>Sell a dozen</button></span>` : ''}</div>`;
    }
    return h + '</section>';
  }
  // the special stall: a different one each season, shared with the other farms
  const STALL_ICON = { trader: '🧳', chickday: '🐣', swap: '🔁', mill: '🌾', groom: '✂️' };
  function stallPreview(M) {
    const S = M && M.stall; if (!S || !CM.STALLS[S.k]) return '';
    return `<div class="card stallpre"><h3>${STALL_ICON[S.k]} Today at the stall: ${esc(S.n)}</h3><p>${esc(CM.STALLS[S.k].d)} <small class="hint">One stall a season, a different one each time. The other farms shop it too.</small></p></div>`;
  }
  // the travelling trader always brings a barn cat and a farm dog pup
  function animalsSale(F) {
    const row = k => { const A = CM.ANIMALS[k], a = { t: 'animal', k }, have = F[k]; return `<div class="buyrow">${Draw.farmAnimal(k, 44)}<span class="bname"><b>${esc(A.n)}</b><small>$${A.p} · ${esc(A.d)}</small>${have ? `<small>You have ${esc(have.nm)}.</small>` : ''}</span><span class="btns">${have ? '' : `<button class="btn small go" data-a="animal" data-k="${k}" type="button" ${dis(a)}>Buy</button>`}</span></div>${have ? '' : whyNot(a)}`; };
    return `<section class="card"><h3>🐾 Farm animals <small>from the travelling trader</small></h3>${row('cat')}${row('dog')}</section>`;
  }
  function stallCard(s, F) {
    const S = s.market.stall; if (!S || !CM.STALLS[S.k]) return '';
    const L = S.left || {}, P = CM.STALL_P, left = n => `<small>${n ? n + ' left' : 'sold out'}</small>`;
    const btn = (what, label, extra) => { const a = Object.assign({ t: 'stall', what }, extra || {}); return `<button class="btn small go" data-a="stall" data-what="${what}"${a.id != null ? ` data-id="${a.id}"` : ''}${a.n != null ? ` data-n="${a.n}"` : ''}${a.to != null ? ` data-to="${a.to}"` : ''} type="button" ${dis(a)}>${label}</button>`; };
    let h = `<section class="card stall"><h3>${STALL_ICON[S.k]} ${esc(S.n)}</h3><p class="hint">${esc(CM.STALLS[S.k].d)} Here this season only; the other farms shop it too.</p>`;
    if (S.k === 'trader') {
      h += `<div class="lotpick">${Draw.portrait(sampleOf('marans'), 48)}<span><b>Marans pullet</b><small>$${P.pullet} · lays dark chocolate eggs next season (a dozen sells for $${CM.COLOUR_P.choc} more) · sold nowhere else</small>${left(L.pullet)}</span><span class="btns">${btn('pullet', '+1')}</span></div>`;
      h += `<div class="lotpick">${Draw.egg(28, CM.BREED[S.eggs].egg)}<span><b>A box of ${P.box} ${esc(CM.BREED[S.eggs].n)} hatching eggs</b><small>$${P.eggs} · fertile: set them in the incubator tonight, or they spoil</small>${left(L.eggs)}</span><span class="btns">${btn('eggs', 'Buy a box')}</span></div>`;
    } else if (S.k === 'chickday') {
      const p = CM.BUY.chick[S.br] + P.chickUp, to = chickTo(F), x = to ? { to: to.id } : {};
      h += `<div class="lotpick">${Draw.portrait({ b: S.br, s: 'c', sx: 'h', lk: { col: 0, comb: 1, mark: 0 }, c: 2, q: [] }, 48)}<span><b>${esc(CM.BREED[S.br].n)} pullet chicks</b><small>$${CM.BUY.chick[S.br]} + $${P.chickUp} for sexing = $${p} each · every one a pullet · ${to ? `for ${esc(to.nm)} to raise` : 'needs a brooder, or a Motherly hen'}</small>${left(L.chick)}</span><span class="btns">${btn('chick', '+1', Object.assign({ n: 1 }, x))}${L.chick >= 3 ? btn('chick', '+3', Object.assign({ n: 3 }, x)) : ''}</span></div>${chickToChooser(F)}`;
    } else if (S.k === 'swap') {
      const roos = F.birds.filter(b => b.s === 'r' && !CM.isDuck(b) && b.a >= 1);
      h += `<div class="lotpick">${Draw.portrait(sampleOf(S.br), 48)}<span><b>${/^[AEIOU]/.test(CM.BREED[S.br].n) ? "An" : "A"} ${esc(CM.BREED[S.br].n)} pullet for a rooster</b><small>Bird for bird, no money. She lays from next season.</small>${left(L.swap)}</span></div>`;
      h += roos.length ? `<div class="birdgrid">${roos.map(b => `<div class="swapc">${Draw.portrait(b, 40)}<small>${esc(b.nm)}</small>${btn('swap', 'Swap', { id: b.id })}</div>`).join('')}</div>` : '<p class="hint">You have no rooster or cockerel to swap.</p>';
    } else if (S.k === 'mill') {
      const layers = F.birds.filter(b => b.s === 'h' && !CM.isDuck(b) && b.a >= 2 && b.a < CM.OLD && !b.br).length;
      h += `<div class="lotpick"><span class="oi">🌾</span><span><b>Mill feed</b><small>$${P.feed} a bag (usually $${CM.bagPrice(s)})</small>${left(L.feed)}${whyNot({ t: 'stall', what: 'feed', n: 1 })}</span><span class="btns">${btn('feed', '+1', { n: 1 })}${btn('feed', '+3', { n: 3 })}</span></div>`;
      h += `<div class="lotpick"><span class="oi">🌻</span><span><b>Heritage grain</b><small>$${P.grain} a sack · tonight each hen who lays lays ${CM.GRAIN} more: ${layers} hen${layers === 1 ? '' : 's'} × ${CM.GRAIN} = ${layers * CM.GRAIN} more eggs${F.grain ? ' · <b>bought</b>' : ''}</small>${left(L.grain)}</span><span class="btns">${btn('grain', 'Buy a sack')}</span></div>`;
    } else if (S.k === 'groom') {
      const best = Object.keys(CM.CLASSES).map(c => [c, CM.bestFor(F, c)]).filter(x => x[1]);
      h += `<p>$${P.groom} a bird. ${CM.isFair(s.t) ? 'The fair is tonight.' : 'The fair is at the end of Summer.'} ${left(L.groom)}</p>`;
      h += best.length ? best.map(([c, b]) => `<div class="lotpick">${Draw.portrait(b, 44)}<span><b>${esc(b.nm)}</b><small>${esc(CM.CLASSES[c].n)}: show score ${CM.showScore(b)}${b.gk ? ' (groomed)' : ` → ${CM.showScore(b) + 1}`}</small></span><span class="btns">${btn('groom', 'Groom', { id: b.id })}</span></div>`).join('') : '<p class="hint">No bird old enough to show yet.</p>';
    }
    return h + '</section>';
  }
  // colour eggs: blue, olive and chocolate by the dozen, and a rainbow dozen, each shown as a sum
  function colourSale(s, F) {
    const have = CM.eggColours(F), eat = CM.eggPrice(s), left = Math.max(0, CM.COLOUR_DZ - (F.cdz || 0));
    const sum = k => left ? `$${eat} + $${CM.COLOUR_P[k]} = $${eat + CM.COLOUR_P[k]}` : `$${eat} (the eating price)`;
    let h = `<section class="card colour"><h3>🌈 Colour eggs</h3><p>Blue, olive and chocolate eggs sell by the dozen for the eating price plus a premium. A <b>rainbow dozen</b> is 3 eggs each of ${CM.RAINBOW} colours. ${left ? `The stall wants <b>${left} more colour dozen${left > 1 ? 's' : ''}</b> from you this season; after that, the eating price.` : '<b>The stall has all the colour eggs it wants from you this season.</b>'}</p>`;
    h += `<div class="eggrow">${['white', 'cream', 'brown', 'olive', 'blue', 'choc'].concat(have.duck ? ['duck'] : []).map(k => `<span>${Draw.egg(18, k)}<small>${have[k] || 0}</small></span>`).join('')}</div>`;
    for (const k of ['blue', 'olive', 'choc']) {
      const n = have[k] || 0; if (!n) continue;
      h += `<div class="lotpick">${Draw.egg(26, k)}<span><b>${esc(cap(CM.EGG_COL[k].n))}: ${n} eggs</b><small>A dozen: ${sum(k)}</small></span>${n >= 12 ? `<span class="btns"><button class="btn small go" data-a="sellColour" data-kind="${k}" type="button" ${dis({ t: 'sellColour', kind: k, dz: 1 })}>Sell a dozen</button></span>` : ''}</div>`;
    }
    const dk = have.duck || 0, dleft = Math.max(0, CM.DUCK_DZ - (F.ddz || 0));
    if (dk || CM.pondHomes(F).length) h += `<div class="lotpick">${Draw.egg(28, 'duck')}<span><b>Duck eggs: ${dk}</b><small>A dozen: ${dleft ? `$${eat} + $${CM.COLOUR_P.duck} = $${eat + CM.COLOUR_P.duck} (${dleft} more dozen wanted)` : `$${eat} (the eating price: the stall has its duck eggs)`}</small></span>${dk >= 12 ? `<span class="btns"><button class="btn small go" data-a="sellColour" data-kind="duck" type="button" ${dis({ t: 'sellColour', kind: 'duck', dz: 1 })}>Sell a dozen</button></span>` : ''}</div>`;
    const rb = CM.rainbowOf(F);
    h += `<div class="lotpick"><span class="rainbow">${(rb || ['white', 'brown', 'blue', 'choc']).map(k => Draw.egg(18, k)).join('')}</span><span><b>Rainbow dozen</b><small>${rb ? rb.map(k => `${12 / CM.RAINBOW} ${CM.EGG_COL[k].n}`).join(' + ') + ': ' + sum('rainbow') : `Needs 3 eggs each of ${CM.RAINBOW} colours: ${sum('rainbow')}`}</small></span>${rb ? `<span class="btns"><button class="btn small go" data-a="sellColour" data-kind="rainbow" type="button" ${dis({ t: 'sellColour', kind: 'rainbow', dz: 1 })}>Sell a rainbow</button></span>` : ''}</div>`;
    if (!['blue', 'olive', 'choc'].some(k => have[k])) h += `<p class="hint">Easter Eggers lay blue, Marans chocolate, an Olive Egger olive; Leghorns white and Silkies cream count toward a rainbow.</p>`;
    return h + '</section>';
  }
  function lastTrip() {
    const e = st().ev.slice().reverse().find(x => x.k === 'back' && x.f === ME && x.t === st().t);
    if (!e || !e.trip) return '';
    const T = e.trip;
    return `<div class="card"><h3>Today's trip</h3>${T.sold.length ? `<p>Sold: ${esc(T.sold.join(', '))} (+$${T.cashIn})</p>` : ''}${T.bought.length ? `<p>Bought: ${esc(T.bought.join(', '))} (−$${T.cashOut})</p>` : ''}</div>`;
  }
  function marketArt() {
    return `<svg viewBox="0 0 360 90" class="mart" aria-hidden="true"><rect width="360" height="90" fill="#cfe7f5"/><rect y="66" width="360" height="24" fill="#8c8478"/>
      ${[0, 1, 2].map(i => `<g transform="translate(${20 + i * 115} 20)"><rect width="90" height="46" fill="#fff8e7" stroke="#8d3b2a"/><path d="M-4 0 h98 l-6 -14 h-86 z" fill="${['#b5452b', '#2f7fb8', '#5b8c32'][i]}"/><path d="M0 0 v-14 M18 0 v-14 M36 0 v-14 M54 0 v-14 M72 0 v-14 M90 0 v-14" stroke="#fff" stroke-width="5" opacity=".5"/>${i === 0 ? Draw.egg(14) : ''}</g>`).join('')}
      ${Draw.hen(70, 64, 0.7, '#c8742c')}${Draw.chick(190, 64, 1)}${Draw.rooster(300, 64, 0.7, { left: true })}</svg>`;
  }
  function sellAsk(id) {
    const b = birdById(id); if (!b) return;
    openSheet(() => `${closeBtn}<div class="center">${Draw.portrait(b, 110)}</div><h2>Sell ${esc(b.nm)}?</h2>
      <p>${esc(CM.BREED[b.b].full)} ${esc(stageWord(b))}, ${hearts(b.c)}</p><ul class="life">${b.log.slice(-4).map(([t, x]) => `<li><small>${esc(cap(CM.when(t)))}</small> ${esc(x)}</li>`).join('')}</ul>
      <p>${b.s === 'h' && b.eg ? `${b.eg} eggs in her life. ` : ''}${b.s === 'r' && b.kids ? `Father of ${b.kids} chick${b.kids > 1 ? 's' : ''}. ` : ''}${b.rb.length ? `${b.rb.length} ribbon${b.rb.length > 1 ? 's' : ''}. ` : ''}A family at the market will give ${b.s === 'r' || b.sx === 'r' ? 'him' : b.s === 'c' && !b.sx ? 'it' : 'her'} a home.</p>
      <p class="demand">${esc(demandWords(me(), b))}</p>
      <div class="col">${sellNowBtn(me(), [b], 'quickSell')}${b.fs || (b.s === 'c' && b.m) ? '' : `<button class="btn" data-a="setPrice" data-id="${b.id}" data-p="${CM.suggestPrice(st(), b).p}" type="button">List at $${CM.suggestPrice(st(), b).p} and wait for a farm</button>`}<button class="btn ghost" data-a="close" type="button">Keep ${esc(b.nm)}</button></div>`);
  }
  function stepper(key, min, max) {
    const v = U.q[key];
    return `<span class="step"><button class="btn small" data-a="q" data-key="${key}" data-d="-1" data-min="${min}" data-max="${max}" type="button" aria-label="Fewer">−</button><b>${v}</b><button class="btn small" data-a="q" data-key="${key}" data-d="1" data-min="${min}" data-max="${max}" type="button" aria-label="More">+</button></span>`;
  }

  // ---------- the fair tab ----------
  function fairTab() {
    const s = st(), F = me();
    let h = `<div class="pad"><h2>🎀 The county fair</h2>`;
    if (F.at) return h + `<p>The fair and the contracts are for your home farm's birds.</p><button class="btn" data-a="farm" data-to="0" type="button" ${dis({ t: 'farm' })}>🏡 Back to the home farm</button></div>`;
    const key = '<p class="fairkey">Score = 🐔 breed + ❤️ hearts + extras (★ stock, ✨ Show-off, 🧴 kit, 🎓 strut) + 🎲 the judge\'s die' + (CM.isFair(s.t) ? ` + 🎪 a fair game (0–${CM.FAIRG_MAX})` : '') + '. Most wins each class.</p>' + `<p class="fairpay">🎀 <b>1st pays $${CM.PRIZE[0]}, 2nd $${CM.PRIZE[1]}</b>, in each of the three classes. Best in Show pays $${CM.BIS} more.${whyBtn('fair')}</p>`;
    if (CM.isFair(s.t)) {
      const ent = CM.entriesOf(F), pick = {};
      for (const c in CM.CLASSES) {
        const pool = F.birds.filter(b => CM.fairClass(b) === c && !b.sick).sort((a, b) => CM.showScore(b) - CM.showScore(a));
        pick[c] = pool.length > 1 ? `<h4>Enter instead</h4><div class="birdgrid">${pool.map(b => `<button class="bchip ${ent[c] && ent[c].id === b.id ? 'on' : ''}" data-a="enter" data-c="${c}" data-id="${b.id}" type="button">${Draw.portrait(b, 50)}<small>${esc(b.nm)} · ${CM.showScore(b)}</small></button>`).join('')}</div>` : '';
      }
      const packed = F.entries.length, names = Object.keys(CM.CLASSES).map(c => ent[c]).filter(Boolean).map(b => b.nm);
      h += `<div class="row packrow"><button class="btn ${packed ? '' : 'go'} big" data-a="pack" type="button" ${packed || !names.length || !myTurn() ? 'disabled' : ''}>${packed ? '✓ Crate packed' : '🧺 Pack the crate'}: ${esc(andList(names)) || 'nobody to enter'}</button></div>`;
      h += `<p><b>Tonight!</b> Your likely entries, what they score, and how to do better.</p>${key}` + (window.CMFair ? CMFair.gamesHtml() + CMFair.tipsHtml({ pick }) : '');
    } else {
      const next = s.t - (s.t % 4) + 1 + (s.t % 4 > 1 ? 4 : 0);
      h += next < s.end ? `<p>Next fair: end of Summer, year ${CM.yearOf(next)}. Classes: best hen, best rooster, best young bird. Your likely entries today, and how to raise them before then:</p>${key}${window.CMFair ? CMFair.tipsHtml() : ''}` : '<p>No more fairs this game.</p>';
    }
    if (F.ribbons.length) h += `<section class="card"><h3>Your ribbons</h3>${F.ribbons.map(r => `<div class="kv">${Draw.ribbon(r.place, 26)}<span>${esc(r.nm)}: ${esc(r.c === 'bis' ? 'Best in Show' : CM.CLASSES[r.c].n)}, ${esc(CM.when(r.t))}</span></div>`).join('')}</section>`;
    st().fairs.forEach((fr, i) => { if (i < st().fairs.length - 3) return; h += `<section class="card"><h3>Fair, ${esc(CM.when(fr.t))}</h3>${fairResultHtml(i)}</section>`; });   // the last three (a long game keeps many)
    return h + '</div>';
  }
  function fairPick(c, id) {
    const F = me(), ent = CM.entriesOf(F), ids = [];
    for (const k in CM.CLASSES) { const b = k === c ? birdById(id) : ent[k]; if (b) ids.push(b.id); }
    act({ t: 'enter', ids }, true);
  }


  // ---------- contracts: the year's board ----------
  // one card a contract: what it needs (chips), the deadline and the money, every farm's numbers from what anyone can
  // see (a rival's hearts show as ?), who signed (✍️), and a Sign button. Judged ones show the result instead.
  const SEASON_ICON = t => SICON[t % 4] + ' ' + CM.SEASONS[t % 4];
  function reqChip(r) {
    const rule = r.max != null ? `${r.n}: ${r.max === 0 ? 'none' : 'at most ' + r.max} (+${r.pts} pts)` : `${r.n}: ${r.need} or more (${r.per} pt${r.per > 1 ? 's' : ''} each, up to ${r.cap})`;
    return `<span class="ctrreq" title="${esc(rule)}">${r.i} ${r.max != null ? esc(r.s) : `${r.need}+ ${esc(r.s)}`}${r.per > 1 ? ` <small>×${r.per}</small>` : ''}</span>`;
  }
  function ctrRow(s, c, F, sc, pay) {
    const C = CM.CONTRACTS[c.k], mine = F.id === ME, signed = c.sign.indexOf(F.id) >= 0;
    const vals = C.req.map((r, i) => { const p = sc.parts[i]; return `<span class="v ${p.ok === true ? 'ok' : p.ok === false ? 'no' : ''}" title="${esc(r.n)}">${r.i}${p.v == null ? '?' : p.v}</span>`; }).join('');
    return `<div class="ctrrow ${mine ? 'me' : ''} ${signed ? 'signed' : ''}"><span class="fn">${signed ? '✍️ ' : ''}${esc(mine ? 'You' : F.name)}</span><span class="vs">${vals}</span><b class="pts">${sc.pts}${sc.hid ? '+?' : ''} pts</b>${pay != null ? `<b class="pay ${pay ? 'ok' : ''}">${pay ? '$' + pay : '–'}</b>` : ''}</div>`;
  }
  // a contract in sentences: what you must have, by when, what it pays, and where you stand on each must
  function ctrWords(s, c) {
    const C = CM.CONTRACTS[c.k]; if (!window.CMTell) return `<div class="ctrreqs">${C.req.map(reqChip).join('')}</div>`;
    const x = CMTell.contract(s, ME, c);
    // under 60 words a card (tests/regress-contracts.js): the deadline, each must with what you have, the pay
    const pay = `<p class="ctrpay">With all: best farm <b>$${C.prize}</b>, others <b>$${C.fee}</b>.</p>`;
    if (c.res) return `<p class="ctrline">${esc(x.line)}</p>`;
    return `<p class="ctrline">Have all by ${esc(x.when)}:</p><div class="ctrmust">${x.musts.map((m, i) => `<span class="ctrreq ${m.ok ? 'ok' : 'no'}" title="${esc(m.what)}">${m.ok ? '✓' : '✗'} ${C.req[i].i} ${esc(cap(m.s))}${m.max ? (m.ok ? '' : ` (${m.have} to fix)`) : ` (you: ${m.have})`}</span>`).join('')}</div>${pay}${whyBtn('contract', c.k)}`;
  }
  function ctrCard(s, c) {
    const C = CM.CONTRACTS[c.k], R = c.res;
    const head = `<div class="ctrhead"><span class="ci">${C.i}</span><b>${esc(C.n)}</b><span class="chip">${SEASON_ICON(c.due)}</span>${c.res ? `<span class="chip prize">🏆 $${C.prize} · $${C.fee}</span>` : ''}</div>${ctrWords(s, c)}`;
    if (R) {
      const nm = f => f === ME ? 'You' : s.farms[f].name, w = R.rows[0];
      const line = !R.rows.length ? 'Nobody signed up.' : !R.win.length ? 'Nobody met it.' : `🏆 ${esc(R.win.map(nm).join(' and '))}: ${w.pts} pts, $${w.pay}`;
      return `<div class="ctr ctrdone" data-k="${c.k}">${head}<p class="ctrwin">${line}</p>${R.rows.map(r => ctrRow(s, c, s.farms[r.f], { parts: C.req.map((q, i) => ({ v: r.vals[i], ok: q.max != null ? r.vals[i] <= q.max : r.vals[i] >= q.need })), pts: r.pts }, r.pay)).join('')}</div>`;
    }
    const order = [me()].concat(s.farms.filter(F => F.id !== ME));
    const rows = order.map(F => ctrRow(s, c, F, CM.ctrSeen(s, ME, F, c))).join('');
    const signed = c.sign.indexOf(ME) >= 0;
    const btn = signed ? `<button class="btn small" data-a="ctrSign" data-k="${c.k}" type="button" disabled title="You have signed up for it.">✍️ Signed</button>` : `<button class="btn small ${myTurn() && !CM.check(s, ME, { t: 'sign', k: c.k }) ? 'go' : ''}" data-a="ctrSign" data-k="${c.k}" type="button" ${dis({ t: 'sign', k: c.k })}>✍️ Sign up</button>`;
    const full = !signed && !c.res && CM.signedN(s, me()) >= CM.SIGN_MAX;
    return `<div class="ctr" data-k="${c.k}">${head}${rows}<div class="row">${full ? `<small class="hint signfull">You have signed your ${CM.SIGN_MAX} for this year.</small>` : btn}</div></div>`;
  }
  function boardHtml() {
    const s = st(), B = s.ctr;
    let h = '';
    if (B) {
      const left = CM.SIGN_MAX - CM.signedN(s, me());
      h += `<section class="card ctrboard"><h3>📋 Contracts, year ${B.y} <small>${left ? `sign up for ${left} more (free)` : `you have signed up for ${CM.SIGN_MAX}`}</small></h3>${B.cs.map(c => ctrCard(s, c)).join('')}</section>`;
    }
    const past = (s.ctrPast || []).filter(c => c.res && CM.yearOf(c.due) === CM.yearOf(s.t) - 1);
    if (past.length) h += `<details class="card ctrboard past" ${s.t % 4 === 0 ? 'open' : ''}><summary>📋 Last year's contracts</summary>${past.map(c => ctrCard(s, c)).join('')}</details>`;
    return h;
  }
  // the lot's button to the board: how many signed, how many you lead (on what you can see)
  function ctrBtn() {
    const s = st(), B = s.ctr; if (!B || held('contracts')) return '';
    const mine = B.cs.filter(c => !c.res && c.sign.indexOf(ME) >= 0);
    const lead = mine.filter(c => { const m = CM.ctrScore(s, me(), c); return m.met && s.farms.every(F => F.id === ME || c.sign.indexOf(F.id) < 0 || CM.ctrSeen(s, ME, F, c).pts < m.pts); }).length;
    const txt = mine.length ? `${mine.length} signed${lead ? `, leading ${lead}` : ''}` : CM.signedN(s, me()) < CM.SIGN_MAX && B.cs.some(c => !c.res && c.due > s.t) ? 'sign up (free)' : 'the board';
    return `<button class="btn small wide ctrbtn" data-a="tab" data-tab="board" type="button">📋 Contracts: ${esc(txt)}</button>`;
  }
  // the morning after a judging: each contract's winner and every signed farm's points
  // (last: on the card that ends the game, the contracts judged on the last night)
  function ctrMorning(t, last) {
    const s = st(), all = (s.ctrPast || []).concat(s.ctr ? s.ctr.cs : []).filter(c => c.res && c.due === (last ? s.end - 1 : t - 1));
    let h = '';
    if (all.length) h += `<div class="mctr"><h3>📋 Contracts</h3>${all.map(c => { const C = CM.CONTRACTS[c.k], R = c.res, nm = f => f === ME ? 'You' : s.farms[f].name;
      const mine = R.rows.find(r => r.f === ME), miss = mine ? C.req.map((q, i) => (q.max != null ? mine.vals[i] <= q.max : mine.vals[i] >= q.need) ? '' : `${q.max != null ? (q.max === 0 ? 'no ' : 'at most ' + q.max + ' ') : q.need + ' or more '}${q.n} (you had ${mine.vals[i]})`).filter(Boolean) : [];
      return `<p><b>${C.i} ${esc(C.n)}</b>: ${R.win.length ? `🏆 ${esc(R.win.map(nm).join(' and '))} $${R.rows[0].pay}` : 'nobody had every must'}${miss.length ? `. <span class="warn">You missed: ${esc(miss.join('; '))}.</span>` : ''}</p><div class="ctrmini">${R.rows.map(r => `<span class="${r.f === ME ? 'me' : ''}">${esc(nm(r.f))} <b>${r.pts} pts</b> ${C.req.map((q, i) => `${q.i}${r.vals[i]}`).join(' ')}${r.pay ? ` <b>$${r.pay}</b>` : ''}</span>`).join('')}</div>`; }).join('')}</div>`;
    if (!last && t % 4 === 0 && t > 0 && s.ctr && s.ctr.t === t && !held('contracts')) h += `<p class="mctr">📋 New contracts: ${s.ctr.cs.map(c => `${CM.CONTRACTS[c.k].i} ${esc(CM.CONTRACTS[c.k].n)}`).join(', ')}. <button class="linkbtn small" data-a="tab" data-tab="board" type="button">Board</button></p>`;
    return h;
  }

  // ---------- the town board: contracts, farms for sale and who wants birds, on every screen's bottom bar ----------
  // what is up on the board now (its signature): the bar says "new" until you have looked at it
  function boardSig(s) { return `c${s.ctr ? s.ctr.y : 0}d${s.deals ? s.deals.y : 0}`; }
  const dealsOpen = s => s.deals && !me().farm2 ? s.deals.list.filter(d => !d.sold).length : 0;
  function ctrOpen(s, F) { return s.ctr ? Math.min(CM.SIGN_MAX - CM.signedN(s, F), s.ctr.cs.filter(c => !c.res && c.due > s.t && c.sign.indexOf(F.id) < 0).length) : 0; }
  function boardNews(s, F) { const n = Math.max(0, ctrOpen(s, F)) + dealsOpen(s); return !n ? '' : S.board !== boardSig(s) ? 'new' : String(n); }
  function boardAt(id) { U.tab = 'board'; closeSheet(); render(); const e = $(id); if (e) e.scrollIntoView({ block: 'start' }); }
  function boardTab() {
    const s = st(), F = me(), n = Math.max(0, ctrOpen(s, F)), d = dealsOpen(s);
    const farms = !s.eternal ? '<p>Run-down farms come up for sale only in an <b>Eternal</b> game (pick it on the new-game screen), each Spring from year 2.</p>'
      : F.farm2 ? `<p>You own ${esc(F.farm2.nm)}. One extra farm at a time: sell it to buy another. New offers come each Spring.</p>`
      : d ? dealCards(s) : `<p>${CM.yearOf(s.t) < 2 ? 'The first run-down farms come up for sale in Spring of year 2.' : 'Both are sold. New offers come next Spring.'}</p>`;
    return `<div class="pad"><h2>📋 The town board</h2><div class="boardtop"><button class="btn small" data-a="toCard" data-to="ctrs" type="button">📋 Contracts${n ? `: ${n} to sign` : ''}</button><button class="btn small" data-a="toCard" data-to="farmsale" type="button">🏚️ Farms for sale${d ? `: ${d}` : ''}</button><button class="btn small" data-a="tab" data-tab="market" type="button">🙋 Who's buying</button></div>
      <div id="ctrs">${boardHtml()}<p class="hint">New contracts go up each Spring. Sign by the season before the deadline.</p></div>
      <section class="card" id="farmsale"><h3>🏚️ Farms for sale <small>${d ? `${d} now` : ''}</small></h3>${farms}</section></div>`;
  }
  // ---------- rivals ----------
  function rivalsTab() {
    const s = st();
    const race = F => { const r = S && !s.over ? raceOf(F) : null; return r ? `<p class="race ${r.d > 0 ? 'gain' : ''}">${r.d > 0 ? '▲' : r.d < 0 ? '▼' : '='} ${esc(r.txt)}</p>${whyBtn('rival', F.id)}` : ''; };
    return `<div class="pad"><h2>👀 The neighbours</h2>${s.farms.filter(F => F.id !== ME).map(F => `<section class="card rival"><h3>${esc(F.name)}</h3>${race(F)}<div class="minilot">${Draw.lot(F, { mini: true, season: s.t % 4 })}</div>
      <div class="kv"><span>Birds</span><b>${F.birds.length}</b></div><div class="kv"><span>Ribbons</span><b>${F.ribbons.length}</b></div>${F.help && F.help.length ? `<div class="kv"><span>Hired help</span><b>${esc(F.help.map(x => x.nm).join(', '))}</b></div>` : ''}${worthBox(s, F)}</section>`).join('')}
      <section class="card"><h3>Your farm</h3>${worthBox(s, me())}<p class="hint">Worth = cash + every bird at today's market price + half what the buildings cost − anything owed on the land. Tap a farm's worth to see the parts.</p></section></div>`;
  }
  // a farm's worth, with its parts a tap (or a hover) away
  function worthBox(s, F) {
    const w = CM.worthParts(F, s);
    return `<details class="worth"><summary title="${esc(CM.worthWords(w))}"><span>Farm worth now</span><b>$${w.total}</b></summary><div class="kv"><span>Cash</span><b>$${w.cash}</b></div><div class="kv"><span>${F.birds.length} birds at today's prices</span><b>+ $${w.birds}</b></div><div class="kv"><span>Buildings (half what they cost)</span><b>+ $${w.land}</b></div><div class="kv"><span>Owed on the land</span><b>− $${w.owed}</b></div><div class="kv total"><span>Worth</span><b>$${w.total}</b></div></details>`;
  }

  // ---------- sheets ----------
  const closeBtn = '<button class="x" data-a="close" type="button" aria-label="Close">✕</button>';
  function openSheet(fn) { U.sheet = () => { const el = $('sheet'); el.hidden = false; el.innerHTML = `<div class="sheetin" role="dialog">${fn()}</div>`; }; U.sheet(); }
  function closeSheet() { U.sheet = null; U.selTile = null; U.sel = null; $('sheet').hidden = true; $('sheet').innerHTML = ''; }
  // tonight's predator intents: every way in from its side (or the den's one), grouped by what it would meet there.
  // No numbers: "3 ways in: the fence by the west woods stops it".
  function intents(F, x) {
    const P = CM.PRED[x.k]; if (!P || !P.ground || x.when !== 'tonight' || !x.edge) return [];
    const by = {};
    for (const m of CM.wayIn(st(), F, x)) {
      const dig = m.res === 'fence' && m.dig ? ` (it may dig under: a dig guard stops that)` : '';
      const say = { fence: () => `${CM.defWords(F, m.at)} stops it${dig}`, trap: () => `it walks into the trap ${CM.placeName(F, m.at)}`, lock: () => `it finds ${m.what || 'the door'} locked`, open: () => `it gets into ${m.what}`, nothing: () => 'it finds nothing to eat', dog: () => `${F.dog.nm} the dog chases it off near the kennel` };
      const txt = m.res === 'open' && m.guard ? `${F.dog.nm} the dog chases it off ${m.what}` : say[m.res] ? say[m.res]() : m.res;
      (by[txt] = by[txt] || { n: 0, bad: m.res === 'open' && !m.guard, txt }).n++;
    }
    return Object.values(by).sort((a, b) => b.bad - a.bad || b.n - a.n);
  }
  const EATS = { fox: '1 to 3 grown birds, from a run, a pond or an open coop', raccoon: '2 birds, 3 chicks or a bag of feed', possum: 'eggs (up to 6), and sometimes a bird', snake: 'eggs and chicks only, never grown birds', weasel: 'chicks (up to 3); with no chicks, a bird', stray: 'a grown bird', hawk: 'a bird out in a run with no netting', owl: 'a bird out in a run with no netting', rat: 'eggs, feed and chicks' };
  function threatCard(i) {
    const x = CM.threats(st(), me())[i]; if (!x) return;
    const P = CM.PRED[x.k], plan = intents(me(), x);
    const ways = P && P.ground && x.edge && x.when === 'tonight' ? CM.wayIn(st(), me(), x) : [], none = ways.length > 0 && ways.every(m => m.res === 'nothing');
    const eats = EATS[x.k] ? `<p class="eats"><b>It eats:</b> ${esc(EATS[x.k])}.${none ? ` <b class="good">You have none of that tonight: it will find nothing.</b>` : ''}</p>` : '';
    openSheet(() => `${closeBtn}<div class="center">${P ? Draw.predator(x.k, 110) : `<div class="bigicon">${{ cold: '❄️', sick: '🤒', hunger: '🌾' }[x.k] || '!'}</div>`}</div><h2>${esc(x.txt)}</h2>${eats}<p><b>When:</b> ${esc(x.when)}</p>${plan.length ? `<div class="kvs">${plan.map(p => `<div class="kv ${p.bad ? 'bad' : ''}"><span>${x.den ? 'Its way in' : `${p.n} way${p.n > 1 ? 's' : ''} in`}</span><b>${esc(cap(p.txt))}</b></div>`).join('')}</div>` : ''}${P && P.ground && x.edge && !x.den && x.when === 'tonight' ? tracksBtn(x) : ''}${x.k === 'cold' ? '<p>A hard frost. In a coop with no fresh bedding, a chick or an old hen may die of cold (1 chance in 6 each).</p>' : ''}<p><b>What stops it:</b> ${esc(x.stop)}${x.k === 'cold' ? `. Fresh bedding is on the bills when you end ${x.when === 'tonight' ? 'tonight' : 'Winter'}, already ticked: leave it ticked` : ''}.</p>${P ? `<details class="more"><summary>More about ${esc(P.who || 'it')}</summary><p class="hint">${esc(P.d)}</p>` : ''}${P && P.ground && !P.inside ? `<p class="hint">Ground predators come in from one side (the north field, the west woods, the east hedge or the south road) and walk straight across the lot. The first fence (or set trap) on their way stops them, and a fence that stops one is broken until you repair it. Otherwise they go for the first thing they can eat on their way or beside it. The lot marks every way in from tonight's side: red where it would get in.</p>` : ''}${P ? '</details>' : ''}`);
  }
  // looking for tracks: a visit, and the warning narrows to one half of the side
  function tracksBtn(x) {
    if (x.clue) return `<p class="hint">🐾 You found its tracks: it comes in ${esc(x.txt.split(', in ')[1] || 'one half')}.</p>`;
    const a = { t: 'tracks' };
    return `<div class="row"><button class="btn" data-a="tracks" type="button" ${dis(a)}>🐾 Look for tracks (a visit)</button></div><small class="hint">Walk ${esc(CM.EDGE_N[x.edge])}: its tracks show which half it will come in by. Uses one of your ${CM.PETS} visits this season.</small>${whyNot(a)}`;
  }
  // ---------- the graveyard: every bird we lost, and her story ----------
  function graveCard(i) { const g = me().graves[i]; if (!g) return; U.sel = null; openSheet(() => storyHtml(g)); }
  function graveyardSheet() {
    openSheet(() => {
      const G = me().graves || [];
      return `${closeBtn}<h2>Under the old apple tree</h2><p class="hint">${G.length ? `${G.length} bird${G.length > 1 ? 's' : ''} rest${G.length > 1 ? '' : 's'} here. Tap one to remember ${G.length > 1 ? 'them' : G[0].s === 'r' ? 'him' : 'her'}.` : 'Nobody rests here yet.'}</p>
        <div class="graves">${G.map((g, i) => [g, i]).reverse().map(([g, i]) => graveRow(g, i)).join('')}</div>`;
    });
  }
  function graveRow(g, i) {
    return `<button class="brow grave" data-a="grave" data-i="${i}" type="button">${Draw.portrait(ghost(g), 40)}<span class="bi"><b>${esc(g.nm)}</b><small>${esc(cap(howWords(g)))}, ${esc(CM.when(g.t))}</small><small class="ep">${esc(epitaph(g))}</small></span></button>`;
  }
  // a lost bird drawn as she was, without the hearts or ribbons of the living
  const ghost = g => Object.assign({ c: 0, q: [], rb: [] }, g, { c: 0, rb: [], sick: 0, br: 0 });
  // how she died, said gently: "was taken by a fox", "went hungry when the feed ran out"
  function howWords(g) {
    const h = String(g.how || 'died');
    if (h === 'starved') return 'went hungry when the feed ran out';
    if (h === 'died of illness') return 'died of an illness';
    if (h === 'lost in the crush') return 'was lost in a crowded coop';
    if (h === 'died in the cold snap') return 'slipped away in the cold snap';
    if (/^(taken|lost)\b/.test(h)) return 'was ' + h;
    return h;
  }
  function graveWhere(g) { const F = me(), hk = g.at && CM.homeAt(F, g.at); return hk ? (CM.isPond(F, hk) ? ` at ${CM.homeName(F, hk)}` : ` in coop ${CM.homeLetter(F, hk)}`) : ''; }
  // her chicks and the chicks she raised, from the grave and from whoever is on the farm now
  function kinOf(g) {
    const F = me(), all = F.birds.concat(F.graves || []);
    const arr = x => Array.isArray(x) ? x : [];   // a living bird's kids and raised are counts, a grave's are names
    const kids = new Set(arr(g.kids)), raised = new Set(arr(g.raised));
    for (const x of all) if (x.fam && x.id !== g.id) { if (x.fam.mo === g.nm || x.fam.fa === g.nm) kids.add(x.nm); if (x.fam.fo === g.nm) raised.add(x.nm); }
    for (const n of raised) kids.delete(n);
    return { kids: [...kids], raised: [...raised] };
  }
  const someNames = (a, n) => a.length <= n ? andList(a) : a.slice(0, n).join(', ') + ` and ${a.length - n} more`;
  // a few true lines about her, from her own record: the line on her headstone
  function epitaph(g) {
    const roo = g.s === 'r', chick = g.s === 'c', She = roo ? 'He' : 'She', her = roo ? 'his' : 'her';
    const log = (g.log || []).map(l => l[1]), has = re => log.filter(x => re.test(x)), out = [];
    const rbs = g.rbs || [], bis = rbs.some(r => r[1] === 'bis') || has(/Best in Show/).length, firsts = rbs.filter(r => r[0] === 0 && r[1] !== 'bis').length, nrb = Math.max(rbs.length, g.rb || 0);
    if (bis) out.push('Best in Show at the county fair.');
    else if (nrb) out.push(firsts ? `Took ${firsts > 1 ? firsts + ' firsts' : '1st'} at the county fair.` : `Won ${nrb > 1 ? nrb + ' ribbons' : 'a ribbon'} at the county fair.`);
    if (g.s === 'h' && g.eg) out.push(`Laid ${g.eg} egg${g.eg > 1 ? 's' : ''}.`);
    const k = kinOf(g);
    if (k.kids.length) out.push(`${roo ? 'Father' : 'Mother'} of ${someNames(k.kids, 2)}.`);
    else if (roo && g.nk) out.push(`Father of ${g.nk} chick${g.nk > 1 ? 's' : ''}.`);
    if (k.raised.length) out.push(`Raised ${someNames(k.raised, 2)} as ${her} own.`);
    const fought = has(/^fought off/).map(x => x.replace(/^fought off (an? )?/, ''));
    if (fought.length) out.push(`Stood up to ${fought.length > 1 ? fought.length + ' predators' : 'a ' + fought[0]} to save the coop.`);
    if (has(/became your friend/).length || g.c >= 4) out.push(`${She} adored you.`);
    if (g.pet || has(/retired as a pet/).length) out.push(`Kept the coop calm in ${her} old age.`);
    if (has(/^survived/).length) out.push(`Came through ${has(/^survived/).length > 1 ? 'more than one' : 'a'} night with a predator at the door.`);
    if (has(/pulled through/).length) out.push('Pulled through an illness once.');
    const QL = { bossy: 'Bossy to the end.', showoff: 'Loved a crowd.', timid: 'Shy, and gentle with it.', early: roo ? 'Crowed before every dawn.' : 'Always up before the sun.', broody: roo ? 'A family man.' : 'A born mother.', escape: 'Never could stay in a run.' };
    if (out.length < 3) for (const q of g.q || []) if (QL[q] && out.length < 3) out.push(QL[q]);
    if (out.length < 2) {
      const f = g.fam;
      if (chick) out.push(f && f.mo ? `Hatched here to ${f.mo}${f.fa ? ' and ' + f.fa : ''}, and loved for one short season.` : 'Here for one short season, and loved.');
      else if (log.some(x => /came with the farm/.test(x))) out.push('Came with the farm.');
      else if (f && f.mo) out.push(`Hatched here to ${f.mo}${f.fa ? ' and ' + f.fa : ''}.`);
      else out.push('Came to us from the market, and made a home here.');
    }
    return out.slice(0, 3).join(' ');
  }
  // a name in a story: a link to that bird, living or lost, when we know her
  function famLink(nm) {
    if (!nm) return '?';
    const F = me(), b = F.birds.find(x => x.nm === nm), g = !b && (F.graves || []).slice().reverse().find(x => x.nm === nm);
    const x = b || g;
    return x ? `<button class="namelink${g ? ' gone' : ''}" data-a="bird" data-id="${x.id}" type="button">${esc(nm)}${g ? ' <small>🕯️</small>' : ''}</button>` : `<span class="namelink plain">${esc(nm)}</span>`;
  }
  const famLinks = list => list.map(famLink).join(', ');
  function storyHtml(g) {
    const F = me(), roo = g.s === 'r', chick = g.s === 'c', her = roo ? 'his' : chick ? 'their' : 'her', Her = cap(her), him = roo ? 'him' : chick ? 'them' : 'her';
    const B = CM.BREED[g.b] || { full: g.b, n: g.b }, log = g.log || [], f = g.fam, k = kinOf(g);
    const sex = g.b === 'duck' ? (roo ? 'drake' : chick ? 'duckling' : 'duck') : roo ? 'rooster' : chick ? 'chick' : 'hen', from = log[0];
    const kv = (a, b) => `<div class="kv"><span>${a}</span><b>${b}</b></div>`;
    let facts = '';
    if (!roo && !chick && g.eg) facts += kv('Eggs laid', g.eg);
    if ((g.rbs || []).length) facts += kv('Ribbons', (g.rbs || []).map(r => `<span title="${esc(r[1] === 'bis' ? 'Best in Show' : (CM.CLASSES[r[1]] || {}).n || '')}, ${esc(CM.when(r[2]))}">${Draw.ribbon(r[1] === 'bis' ? 0 : r[0], 22)}</span>`).join(''));
    else if (g.rb) facts += kv('Ribbons', g.rb);
    if (g.c != null) facts += kv('Hearts at the end', hearts(g.c));
    const fam = [];
    if (f && f.mo) fam.push(kv('Mother', famLink(f.mo)));
    if (f && f.fa) fam.push(kv('Father', famLink(f.fa)));
    if (f && f.fo) fam.push(kv('Raised by', famLink(f.fo)));
    if (k.kids.length) fam.push(kv(roo ? 'Father of' : 'Mother of', famLinks(k.kids)));
    if (k.raised.length) fam.push(kv(`Raised as ${her} own`, famLinks(k.raised)));
    const missed = (g.miss || []).length ? `<p class="missed">🕯️ ${esc(someNames(g.miss, 4))} missed ${him}.</p>` : g.calm ? `<p class="missed">🕯️ ${esc(g.calm)}, the old pet of the coop, kept the flock calm.</p>` : '';
    return `${closeBtn}<div class="story"><div class="shead">${Draw.portrait(ghost(g), 100)}<div><h2>In memory of ${esc(g.nm)}</h2>
        <p>${esc(B.full)} ${sex}, ${g.a} season${g.a === 1 ? '' : 's'} old${from ? `. ${esc(cap(from[1]))}, ${esc(CM.when(from[0]))}` : ''}.</p>
        ${(g.q || []).length ? `<p>${g.q.filter(q => CM.QUIRKS[q]).map(q => `<span class="quirk" title="${esc(CM.quirkOf(q, g).d)}">${esc(CM.quirkOf(q, g).n)}</span>`).join(' ')}</p>` : ''}</div></div>
      <p class="epitaph">${esc(epitaph(g))}</p>
      <p class="howdied">In ${esc(CM.when(g.t))}, ${esc(g.nm)} ${esc(howWords(g))}${g.how === 'starved' ? '' : esc(graveWhere(g))}.</p>${missed}
      ${facts ? `<div class="kvs">${facts}</div>` : ''}
      ${fam.length ? `<h3>Family</h3><div class="kvs fam">${fam.join('')}</div>` : ''}
      <h3>${Her} story</h3>${log.length ? `<ul class="life">${log.map(([t, x]) => `<li><small>${esc(cap(CM.when(t)))}</small> ${esc(x)}</li>`).join('')}</ul>${g.cut ? `<p class="hint">(${g.cut} older line${g.cut > 1 ? 's' : ''} faded.)</p>` : ''}` : `<p class="hint">${Her} story from before was not written down.</p>`}
      <div class="row"><button class="btn" data-a="graveyard" type="button">🌳 Everyone under the apple tree</button></div></div>`;
  }
  // ---------- time with the birds, all in one sheet ----------
  // who "Pick for me" spends the visits on: birds a fed, roomy coop can't lift (3 hearts and up) first, the fair
  // birds before the Summer fair, then the best layers; timid birds count double
  function petPicks(F) {
    const s = st(), fair = s.t % 4 <= 1;
    const pool = F.birds.filter(b => b.s !== 'c' && b.pt !== s.t && b.c < CM.HEARTS && b.a < CM.OLD + 8);
    pool.sort((x, y) => (y.c >= CM.COMFORT) - (x.c >= CM.COMFORT) || (fair ? CM.showScore(y) - CM.showScore(x) : CM.BREED[y.b].lay - CM.BREED[x.b].lay) || x.id - y.id);
    return pool.slice(0, Math.max(0, CM.PETS - F.pets));
  }
  function petsSheet() {
    openSheet(() => {
      const F = me(), left = CM.PETS - F.pets, picks = petPicks(F), s = st();
      const list = F.birds.filter(b => b.s !== 'c').sort((x, y) => y.c - x.c || x.id - y.id);
      return `${closeBtn}<h2>🤲 Time with the birds</h2><p>${left ? `<b>${left} of ${CM.PETS} visits left</b> this season.` : '<b>No visits left this season.</b>'} A visit is a heart (a timid bird: two). A fed, roomy coop brings a bird up to ${CM.COMFORT} hearts on its own; above that only your time does it, and hearts above ${CM.COMFORT} fade unless you keep visiting. Hearts mean more eggs and better fair scores.</p>
        ${left && picks.length && myTurn() ? `<button class="btn go wide" data-a="petBest" type="button">Pick for me: ${esc(andList(picks.map(b => b.nm)))}</button><small class="hint">${s.t % 4 <= 1 ? 'The fair is this Summer: your best show birds first.' : 'Birds at 3 hearts or more first (only you can lift them), then the best layers.'}</small>` : ''}
        ${(F.help || []).some(x => x.k === 'kid') ? `<p class="hint">🧒 ${esc(CM.helpOf(F, 'kid').nm)}, your farm kid, also spends each evening with the 2 birds who have the fewest hearts.</p>` : ''}
        <div class="pets">${list.map(b => { const a = { t: 'pet', id: b.id }, w = myTurn() ? CM.check(s, ME, a) : 'Not your turn.'; return `<div class="petrow">${Draw.portrait(b, 40)}<span><b>${esc(b.nm)}</b><small>${hearts(b.c)}${b.pt === s.t ? ' · visited today' : ''}${CM.has(b, 'timid') ? ' · timid: counts double' : ''}</small></span><button class="btn small" data-a="pet" data-id="${b.id}" type="button" ${w ? `disabled title="${esc(w)}"` : ''}>Visit</button></div>`; }).join('')}</div>`;
    });
  }
  // the barn cat or the farm dog, tapped on the lot
  function animalCard(k) {
    const F = me(), x = F[k]; if (!x) return;
    openSheet(() => `${closeBtn}<div class="center">${Draw.farmAnimal(k, 110)}</div><h2>${esc(x.nm)}, the ${k === 'cat' ? 'barn cat' : 'farm dog'}</h2>${k === 'cat' ? `<p>She keeps the rats down: ${CM.RATS.cat} a night, the worst coop first. She eats a share of the feed; on a hungry night she may catch a chick.</p>` : CM.trained(F) ? `<p>He sleeps in the kennel and chases off the first ground predator a night that comes for the 8 squares around it (the dashed square on the lot). A hungry dog sleeps through it: keep the feed up.</p>` : `<p>A pup: he chases the hens (a heart a night) and guards nothing until trained. ${CM.ANIMALS.dog.train - (x.tr || 0)} lesson${CM.ANIMALS.dog.train - (x.tr || 0) > 1 ? 's' : ''} to go, a visit each.</p>${myTurn() && !F.trip ? `<div class="row"><button class="btn go" data-a="train" type="button" ${dis({ t: 'train' })}>Train ${esc(x.nm)}</button></div>${whyNot({ t: 'train' })}` : ''}`}`);
  }
  // ---------- hired help ----------
  function helpersSheet() {
    openSheet(() => {
      const F = me(), can = myTurn() && !F.trip;
      return `${closeBtn}<h2>🧑‍🌾 Hired help</h2><p class="hint">Each helper takes a wage every season, paid with the season's bills. Skip the wage and they leave. They stand by the road on your lot.</p>
        ${CM.HELP_KEYS.map(k => { const H = CM.HELP[k], x = CM.helpOf(F, k); return `<section class="card helper"><h3>${H.icon} ${esc(H.n)} <small>$${H.wage} a season</small></h3><p>${esc(H.d)}</p>${x ? `<p><b>${esc(x.nm)}</b> works here (since ${esc(CM.when(x.t))}). ${esc(lastHelp(x))}</p>${can ? `<button class="btn small ghost" data-a="fire" data-k="${k}" type="button">Let ${esc(x.nm)} go</button>` : ''}` : can ? `<button class="btn small go" data-a="hire" data-k="${k}" type="button" ${dis({ t: 'hire', k })}>Hire for $${H.wage} a season</button>${whyNot({ t: 'hire', k })}` : ''}</section>`; }).join('')}
        <p class="hint">Wages this season: $${CM.wages(F)}.</p>`;
    });
  }
  function lastHelp(x) { const e = st().ev.slice().reverse().find(e => e.f === ME && e.k === 'helper' && e.nm === x.nm && !/hired/.test(e.txt)); return e ? `Last: ${e.txt}` : 'Nothing to report yet: helpers work at night.'; }
  function helperCard(k) {
    const F = me(), x = CM.helpOf(F, k); if (!x) return;
    const H = CM.HELP[k];
    openSheet(() => `${closeBtn}<div class="center"><div class="bigicon">${H.icon}</div></div><h2>${esc(x.nm)}, ${esc(H.n.toLowerCase())}</h2><p>${esc(H.d)}</p><p><b>$${H.wage} a season</b>, with the bills. Working here since ${esc(CM.when(x.t))}.</p><p class="hint">${esc(lastHelp(x))}</p><div class="row"><button class="btn" data-a="helpers" type="button">All hired help</button></div>`);
  }
  function billsSheet() {
    U.skipBills = U.skipBills || [];
    openSheet(() => {
      const F = me(), list = CM.bills(st(), F);
      // the clean-out crew for a coop that is not due yet, and that you can still clean by hand for nothing, starts unticked
      const freeCrew = x => /crew:/.test(x.id) && !/yearly clean-out/.test(x.n) && !x.id.startsWith('L1:');
      U.billsSeen = U.billsSeen || {}; for (const x of list) if (freeCrew(x) && !U.billsSeen[st().t + ':' + x.id]) { U.billsSeen[st().t + ':' + x.id] = 1; if (U.skipBills.indexOf(x.id) < 0) U.skipBills.push(x.id); }
      const skip = U.skipBills.filter(id => list.some(x => x.id === id));
      const tot = CM.billTotal(st(), F, skip), ok = tot <= F.cash;
      const warn = [];
      if (CM.eggTotal(F) >= 12 && !F.tripped) warn.push(`${CM.eggTotal(F)} eggs will go bad tonight: you haven't been to market.`);
      else if (CM.eggTotal(F)) warn.push(`${CM.eggTotal(F)} egg${CM.eggTotal(F) > 1 ? 's' : ''} left in the basket will go bad tonight: eggs keep one night${F.tripped ? '' : ', and the market buys whole dozens'}.`);
      if (CM.nestN(F)) warn.push(`${CM.nestN(F)} eggs are still in the nest boxes: tonight the hens peck them and they crack.`);
      for (const b of F.birds) if (b.br && !b.sit && CM.fertN(F)) warn.push(`${b.nm} is broody with no eggs under her.`);
      return `${closeBtn}<h2>End of ${CM.seasonName(st().t)}: the bills</h2><p class="hint">Untick what you can't pay. The cost of skipping lands on the birds named.</p>
        <div class="bills">${list.map(x => { const on = skip.indexOf(x.id) < 0; return `<button class="bill ${on ? 'on' : 'off'}" data-a="bill" data-id="${x.id}" type="button" aria-pressed="${on}"><span class="tick">${on ? '☑' : '☐'}</span><span><b>${esc(x.n)}</b><small>${freeCrew(x) ? (on ? 'Or untick this and clean it yourself, free: tap the coop.' : 'Not ticked: cleaning it yourself is free (tap the coop). Tick to pay the crew instead.') : on ? '' : esc('Skipping: ' + x.skip)}</small></span><b>$${x.cost}</b></button>`; }).join('')}</div>
        <div class="kv total ${ok ? '' : 'bad'}"><span>To pay</span><b>$${tot} of $${F.cash}</b></div>
        ${warn.map(w => `<p class="tdi warn">${esc(w)}</p>`).join('')}
        <div class="row"><button class="btn" data-a="close" type="button">Back to the farm</button><button class="btn go" data-a="payEnd" type="button" ${ok ? '' : 'disabled'}>Pay and end the season</button></div>${ok ? '' : '<small class="why">Not enough money: untick a bill, or go back and sell something.</small>'}`;
    });
  }

  // ---------- menu, help, pause ----------
  function menuSheet() {
    openSheet(() => `${closeBtn}<h2>Menu</h2><div class="col">
      <button class="btn" data-a="help" type="button">How to play</button>
      <button class="btn" data-a="story" type="button">📖 Our story</button>
      <button class="btn" data-a="milestones" type="button">🏅 Milestones</button>
      <button class="btn" data-a="log" type="button">Farm diary</button>
      <button class="btn" data-a="fast" type="button">Fast bots: ${fastBots() ? 'on' : 'off'}</button>
      <button class="btn" data-a="autoCollect" type="button" aria-pressed="${!!LS.get('cm.autoCollect', false)}">Always collect all eggs at dawn: ${LS.get('cm.autoCollect', false) ? 'on' : 'off'} <small>(skips the egg game; 1 in ${CM.COLLECT.all} crack)</small></button>
      ${window.CMSound ? CMSound.menuHtml() : ''}
      ${window.CMGuide ? `<button class="btn" data-a="guide" type="button" aria-pressed="${CMGuide.on()}">First-game guide notes: ${CMGuide.on() ? 'on' : 'off'} <small>(one tip at a time; off shows everything at once)</small></button>` : ''}
      <button class="btn" data-a="tour" type="button">Show the tour <small>(5 steps: what is where)</small></button>
      <button class="btn" data-a="savequit" type="button">Save and quit</button>
      <button class="btn ghost" data-a="endgame" type="button">End this game</button>
      ${onShelf ? '<a class="btn" href="../../index.html">Back to the Game Shelf</a>' : ''}</div>`);
  }
  const HELP = () => `<h2>How to play</h2>
    <p><b>Your acre.</b> A lot 6 squares wide by the road, with an open field behind it. Everything you build takes a square, and every bird has to live somewhere: room is the main limit, alongside money. You can buy the back strip of the field once (2 more rows, $${CM.STRIP_P}).</p>
    <p><b>Goal:</b> after the last season, the farm worth the most wins. Worth = cash + every bird at today's market price + half what your buildings cost − anything owed on the land; the Rivals tab and the end screen show each farm's parts. Fair ribbons pay prize money.</p>
    <h3>The market between the farms</h3><p>The birds for sale are the other farms' birds: each row says which farm, with the bird's name, age, quirks and price (tap ⓘ on a row for the details). The <b>travelling trader</b> is the only seller from outside: he always has ducks, and brings common chickens only when the farms list too few. To sell, put a bird up for sale from her card (or several from the Flock tab's Select): you get a suggested price, with the working ("Barred rooster: usual $6 × 90% = $5"). The other farms buy on their trip if the price is fair. <b>Who's buying</b> on the Market tab says, before you list, which farms are looking for birds: they pay today's full price on the spot. A bird nobody is looking for can still be listed, but few sell; after two unsold nights the dealer collects her. The dealer buys any bird, any time, for two thirds of today's price.</p><p><b>An egg-and-chick farm.</b> Townsfolk buy chicks hatched on your farm, ${CM.CHICK_WANT.join(', ')} of them in Spring, Summer, Fall and Winter, for $${CM.CHICK_P.mix} to $${CM.CHICK_P.silkie} each by breed; farmers buy hatching eggs. Eggs set tonight are chicks to sell next season, before they need room. To keep to eggs, turn hatching off on the Flock tab.</p>
    <p><b>Prices move.</b> Eggs get cheaper after a season when the farms sold more than the town wanted, dearer when few were sold; a kind of bird gets cheaper when farms list many and buy few, and dearer when they buy what is listed; feed costs more when the farms have many birds to feed. Each price has a chart and the reason it moved on the Market tab, and the morning report says what changed. Eggs still keep only one night.</p>
    <h3>Your birds</h3><p>Every bird has a name (tap ✎ to rename), a look, quirks, hearts and a story. A fed coop with room brings a bird up to 3 hearts; above that takes your time: spend time with up to ${CM.PETS} birds a season. Hearts mean more eggs and a better showing at the fair. Crowding, hunger, skipped bedding and losing a flock-mate cost hearts.</p>
    <p>Birds you lose rest under the old apple tree at the top of your lot: tap a headstone to read her story, her family and who missed her.</p>
    <p><b>Time with the birds</b> (on the lot's side panel) lists everyone with their hearts; <b>Pick for me</b> spends every visit left in one tap. In the Flock tab, <b>Select</b> picks several birds to move together or mark for sale. A bird's card has what she would fetch today and from whom, and at market each group (chicks, spare roosters, old hens) sells in one tap.</p>
    <p><b>One pet a coop.</b> A retired hen kept as a pet keeps her coop calm, but two pets in one coop squabble over the best perch: if her coop has a pet already, move her to a coop without one first, or sell her. (Old farms with two pets in a coop keep them.)</p>
    <h3>Chores: the eggs and a clean coop</h3><p><b>Collect the eggs.</b> The night's eggs wait in each coop's nest boxes: a basket on the coop shows how many. Tap it to collect by hand: tap each pile into the basket before it wobbles and cracks, and shoo a hen off the pile she sits on (fertile eggs, with a red dot, go to the hatching tray). Or collect all at once from the to-do list: about 1 egg in ${CM.COLLECT.all} cracks. Driving to market collects all at once too. Eggs left till the next night are lost (and a hen may peck one). A <b>${CM.HELP.collector.n}</b> collects at dawn for you (1 in ${CM.COLLECT.helper} cracks).</p>
    <p><b>Keep the coop clean.</b> Each coop runs from Filthy (0) to Spotless (5). It gets dirtier every night: faster in wet Spring and Fall, when crowded, beside a duck pond or without bedding. Clean (${CM.CLEAN.clean} or more): hens lay a little more, birds settle a heart higher, less illness. Dirty (below ${CM.CLEAN.dirty}): fewer eggs, a heart lost a night, more illness, and flies over the coop. Tap the coop to <b>clean it out</b> yourself (sweep, scrub, wash, fresh straw: the better you do, the cleaner it gets, and a perfect job keeps it spotless a night) or pay the <b>crew</b> $${CM.CLEAN.fee} for a Clean (${CM.CLEAN.crew}), now or on the bills. Every coop needs a <b>yearly clean-out</b> (Fine or better) by the end of Fall, or it gets dirty twice as fast until cleaned. A <b>${CM.HELP.cleaner.n}</b> does all of it for a wage.</p>
    <h3>Hired help</h3><p>${CM.HELP_KEYS.map(k => `<b>${CM.HELP[k].icon} ${CM.HELP[k].n}</b> ($${CM.HELP[k].wage} a season): ${esc(CM.HELP[k].d)}`).join(' ')} Wages come with the season's bills; skip one and that helper leaves. Helpers stand by the road on your lot: tap one to see what they did last night.</p>
    <h3>Reminders</h3><p>Under the threats, the <b>to-do row</b> lists what needs doing this season (broody hens, feed, an open way in, a chick to school...): tap a line to go there; it ticks itself off when done. In a first game, the <b>guide</b> brings things in over the first two seasons: one short note at a time under the to-do row, when each thing matters, and a few buttons (hired help, the back strip, the price board) wait until then. Turn it off in the menu to see everything at once. <b>☀️ Morning</b> reopens the season's report, and <b>🕑 Just now</b> shows the last messages that popped up.</p>
    <h3>Breeds and egg colours</h3><p>${CM.PURE.map(k => `<b>${CM.BREED[k].n}</b>: ${CM.BREED[k].d}`).join(' ')} Marans come only from the travelling trader at market.</p><p>Brown, white and cream eggs sell as eating eggs. <b>Blue</b>, <b>olive</b> and <b>chocolate</b> eggs sell by the dozen for the eating price plus $${CM.COLOUR_P.blue} to $${CM.COLOUR_P.choc}, and a <b>rainbow dozen</b> (3 eggs each of ${CM.RAINBOW} colours) for the eating price plus $${CM.COLOUR_P.rainbow}: ${CM.COLOUR_DZ} colour dozens a season.</p>
    <p><b>Growing up.</b> A chick takes a quarter of a place, the next season a pullet or cockerel half, and the season after that a grown bird a whole one, as she starts to lay. Each coop says how many places its young will need, and when.</p><p>Hens lay from their 2nd season (Leghorns most, Silkies least; Winter about half). At ${CM.OLD} seasons a hen stops laying: keep her as a pet (she keeps her coop calm), sell her or process her. Chicks take their looks and a quirk from their mother and father, and the chicks of a blue-ribbon bird are show stock.</p>
    <h3>Fertile eggs and crosses</h3><p>A coop with a grown rooster lays fertile eggs: he is their father, the hen who laid each one its mother. Two parents of one breed hatch that breed. A Red and a Barred make a <b>Sex-link</b> (${CM.BREED.sexlink.lay} eggs a season, and its chicks show their sex by colour); an Easter Egger with a Red, Barred, Marans or Orpington makes an <b>Olive Egger</b> (olive eggs); a Silkie with a Red or Barred makes a fluffy <b>Silkie cross</b>; a cross with anything makes a <b>Barnyard mix</b>. Crosses are only bred, never sold at market. Give a broody hen a lot of fertile eggs from her card, or set them in an incubator: you see the chicks they will be first. A hen who hatches another hen's eggs raises the chicks as their foster mother.</p>
    <p>At market, fertile eggs also sell as <b>hatching eggs</b>, a dozen of one kind at a time: ${Object.keys(CM.HATCH_P).map(k => `${CM.BREED[k].n} $${CM.HATCH_P[k]}`).join(', ')} a dozen, ${CM.HATCH_DZ} dozen a season; after that they sell as eating eggs.</p>
    <h3>Broody hens and Motherly hens</h3><p><b>Broody</b> is a mood for a season: in Spring or Summer a laying hen may go broody (a Motherly hen or an Orpington twice as often). A broody hen sits on up to ${CM.SIT_MAX} fertile eggs you give her from her card, or, if her nest is empty when the incubator hatches, adopts up to ${CM.SIT_MAX} of its chicks. She lays nothing that season, and the chicks she hatches stay in her coop with her.</p><p><b>Motherly</b> is who she is, all year: a grown Motherly hen raises up to ${CM.MOTHER_MAX} chicks in her own coop, instead of a brooder. Choose her when you buy chicks at market, give her chicks from the brooder on her card, or let her take incubator chicks the brooder has no room for. She guards them: snakes and the cold snap never get her chicks, and they start a heart happier. The cost: she lays half while she has chicks, and four chicks take one bird's place in her coop. Move her and all her young together from her card: to another coop, or to a <b>brood pen</b> ($${CM.BUILD.pen.p}, ${CM.PEN_ROOM} places, for mothers and young only). As they grow, settle or sell them as a group. A Motherly hen who goes broody does both. Chick school's lesson makes a pullet Motherly.</p>
    <h3>Chick school</h3><p>Every chick is a pullet or a cockerel, about half and half, and you find out when it grows up unless you build a <b>chick school</b> ($${CM.BUILD.school.p}). There a chick can be vent-sexed ($${CM.SCHOOL.sex.p}: know now), vaccinated ($${CM.SCHOOL.vax.p}: never falls ill) and, once sexed, given one lesson ($${CM.SCHOOL.train.p}). Pullets: ${CM.LESSON_KEYS.filter(k => CM.LESSONS[k].sx === 'h').map(k => `<b>${CM.LESSONS[k].n}</b> (${esc(CM.LESSONS[k].d)})`).join('; ')}. Cockerels: ${CM.LESSON_KEYS.filter(k => CM.LESSONS[k].sx === 'r').map(k => `<b>${CM.LESSONS[k].n}</b> (${esc(CM.LESSONS[k].d)})`).join('; ')}. Tap the school on your lot to see every chick at once: tick them, then sex, vaccinate or teach them all in one tap, with the cost shown first. A guard rooster stands off 2 birds of a fox or raccoon raid (a plain rooster 1) and lives at peace with another rooster. Sex-link chicks show their sex at hatch by colour. Townsfolk pay $1 more for a known pullet chick. Sell cockerel chicks young, keep one as a guard, or raise them to sell.</p>
    <h3>The special stall</h3><p>Each season one special stall comes to market, never the same one twice running, and every farm shops the same stock: <b>the travelling trader</b> (Marans pullets, sold nowhere else, and boxes of ${CM.STALL_P.box} rare hatching eggs to set that night), <b>chick days</b> (Spring and Summer: chicks sexed at the hatchery, every one a pullet), <b>the swap meet</b> (a spare rooster for a pullet), <b>the feed mill</b> (feed at $${CM.STALL_P.feed} a bag, and heritage grain: that night each hen who lays lays ${CM.GRAIN} more eggs) and <b>the show-grooming kit</b> (before the fair: +1 show score for a bird until the fair is judged). The Market tab shows which stall is there before you drive.</p>
    <h3>The county fair</h3><p>Every Summer, at the end of the season, your best hen, rooster and young bird each walk the ring against the other farms' (one bird a class; choose on the Fair tab, or it picks your best). A bird's <b>show score</b> = its breed (a Silkie or Orpington 3, a Red 1) + its hearts + extras: show stock ★ (chicks of a ribbon winner), Show-off (+2), the grooming kit from the market stall (+1, until the fair), Show strut (+1, chick school). The judge adds a die, 1 to 6 (Show manners from chick school makes a 1 or 2 count as 3). Highest wins the class ($${CM.PRIZE[0]}); 2nd gets $${CM.PRIZE[1]} when 3 or more show; the best of the winners is Best in Show (+$${CM.BIS}). The <b>Fair tab</b> breaks each of your likely entries into its parts, says what would raise it, and sets it beside the rivals' likely entries (from what you can see: breed, show stock, earlier fairs). After the judging, each placing says why, in numbers.</p>
    <p><b>Fair-day games</b> (Summer, on the Fair tab): <b>Guess the rooster</b> (his weight, from a picture and hints that come as the clock runs), <b>Egg hunt for the broody hen</b> (find the eggs in the fair pen) and <b>Chicken hide and seek</b> (a young bird hides behind one of 12 bales and crates; an empty spot clucks how near it is). Each is 10 to 20 seconds and adds 0 to ${CM.FAIRG_MAX} to one entry: the rooster, the hen, the young bird. Skip one and its points are lost. The other farms play too. The points help, but the bird and the die still decide.</p>
    <h3>Contracts</h3><p>Each Spring a board of 3 contracts goes up (4 with 4 farms), the same for every farm: ${CM.CTR_KEYS.map(k => `${CM.CONTRACTS[k].i} ${CM.CONTRACTS[k].n.toLowerCase()}`).join(', ')}. Each card shows what it needs (chips), its deadline and its money (🏆 prize · fee). Sign up for up to ${CM.SIGN_MAX} a year on the <b>Board</b> tab (free). At the end of the deadline season, the signed farm with the most points that meets every minimum wins the prize; any other signed farm that meets it gets the fee. Points: each count times its ×, up to a cap; "none lost", "no dirty coop" and "tidy lot" add a flat 3. You see the rivals' numbers, except hearts (?) until the judging; the morning after shows every farm's points. Year 1's board has no Summer deadline.</p>
    <h3>Ducks</h3><p>Build a <b>pond</b> ($${CM.BUILD.pond.p}) and buy Pekin ducks at market: a pond holds ${CM.POND_ROOM}. Duck eggs are big and sell for the eating price + $${CM.COLOUR_P.duck} a dozen (${CM.DUCK_DZ} dozen a season). Ducks are messy: the pond needs clean water ($${CM.POND_WATER} a season); skip it and the pond turns to mud, and the ducks lose hearts and may fall ill. Foxes love ducks; hawks, owls and snakes leave grown ducks alone. A drake makes the pond's eggs fertile, but no hen will sit on duck eggs: set them in the incubator, where they take ${CM.DUCK_HATCH} nights. Ducklings grow up in the brooder and move to the pond. Ducks and chickens never cross.</p>
    <h3>Building</h3><p><b>Coop:</b> room for 2, plus 2 for each run joined to it (up to 4 runs). Two roosters in one coop squabble. <b>Brooder</b> for chicks (or a Motherly hen instead), <b>incubator</b> for fertile eggs (from a coop with a grown rooster), <b>feed shed</b> (8 bags), <b>garden</b> (feeds 6 birds of the coop beside it), <b>fence</b>, <b>trap</b>. Locks go on coops, brooders and sheds; netting on runs.</p>
    <h3>Predators</h3><p>Each dawn you see what is coming tonight, and from which side: the <b>north field</b>, the <b>west woods</b>, the <b>east hedge</b> or the <b>south road</b> (hawks and owls come from overhead). Foxes come from the woods or the field, raccoons from the road or the hedge, possums through the hedge, snakes from the field or the woods, weasels from the woods or the hedge, and stray dogs up from the road. You know the side, never the exact way in: a ground predator walks straight across the lot from its side, and the first fence or set trap on its way stops it (snakes slip through fences); otherwise it goes for the first thing it can eat on its way or beside it. The lot marks every way in from tonight's side, green where something stops it and red where it would get in. <b>Look for tracks</b> (a visit) to learn which half of the side it will use. Locks keep raccoons, possums, foxes, weasels and stray dogs out of coops. Hawks and owls drop on runs without netting. A predator that eats comes back next season the same way: its den shows on the lot.</p>
    <h3>Repairs</h3><p>A defence that stops a predator takes the knock. A fence that stops one is <b>broken</b>, and netting a hawk dives at is <b>torn</b>: they stop nothing until repaired. A lock is stronger: the first stop <b>bends</b> the latch (it still holds, but a weasel slips through a bent latch) and the second breaks it. A broken defence shows a red 🔧 on the lot and a line on the to-do list: tap it and repair it for $${CM.REPAIR}, one tap. A chore hand mends everything at dawn for free. Foxes and stray dogs can dig under a plain fence: a <b>dig guard</b> ($${CM.UP.wire.p}) stops that.</p>
    <h3>Rats, the barn cat and the farm dog</h3><p>Rats don't come from a side: they move into a dirty coop, or one where eggs are left in the nest boxes overnight. They eat those eggs, then feed (unless it is in a locked shed), then chicks. A clean coop with the eggs collected starves them out; <b>rat traps</b> ($${CM.UP.rtrap.p}) catch one a night; a <b>barn cat</b> ($${CM.ANIMALS.cat.p} from the travelling trader) catches ${CM.RATS.cat}. Feed her: a hungry cat may catch a chick. A <b>farm dog</b> pup ($${CM.ANIMALS.dog.p}) needs a kennel; once trained (${CM.ANIMALS.dog.train} visits) he chases off the first ground predator a night that comes for the 8 squares around his kennel, with nothing broken. Untrained, he chases the hens. Both eat a share of the feed. A <b>chicken tractor</b> ($${CM.BUILD.tractor.p}) is a pen on wheels for ${CM.TRACTOR_ROOM}: move it each season to fresh grass (tap it, then an empty square) and it is spotless and its birds eat half (not in Winter). It is flimsy: keep it beside a fence or near the dog.</p>
    <h3>Eternal mode</h3><p>Pick <b>Eternal</b> on the new-game screen to just raise your chickens: there is no last season and no winner. The year goes round (contracts each Spring, the fair each Summer) and the rival farms keep farming. <b>📖 Our story</b> in the menu tells the farm's story so far: the years, eggs, ribbons and the best birds. Save and quit any time; Continue picks it up.</p>
    <h3>Milestones</h3><p>${Object.keys(CM.MILESTONES).length} milestones, in any game: eggs, the flock, chicks, the fair, contracts, keeping birds safe, the farm and run-down farms. <b>🏅 Milestones</b> beside the lot lists them, with a bar for each one to go. When one is close, the to-do list says so (one at a time); earning one brings a small card and a fanfare.</p>
    <h3>Run-down farms (Eternal)</h3><p>From Spring of year 2, two poorly run farms come up for sale each Spring, on the <b>Board</b> tab (the rival farms are not for sale, and they don't buy). Each has one trouble: ${CM.TROUBLE_KEYS.map(k => `${CM.TROUBLES[k].i} ${CM.TROUBLES[k].n.toLowerCase()}`).join(', ')}. Buy one and the tabs above the lot switch between your home farm and it; the bar over its lot counts what is left to fix. Fixed, its land is worth $${CM.FARM2_LAND.fixed} instead of $${CM.FARM2_LAND.run}. The cash, feed, eggs and hired help are shared; each farm has its own coops, birds and night (the predators come to both). The fair and contracts are for the home farm. Take a bird between the farms from her card. Sell the farm (its land, half its buildings and its birds) to buy another: one extra farm at a time.</p>
    <h3>Sound</h3><p>The yard has its sounds: birdsong by day, crickets at night, a cluck when you tap a hen and a call when a predator comes in. Turn sound on or off, or change the volume, in the menu (☰).</p>
    <h3>A season</h3><ol><li>Collect the eggs, clean a dirty coop, build, move birds, spend time with them.</li><li>Drive to market once: sell hatching eggs and eating eggs (they keep one night), buy feed and the other farms' birds (in tabs: Hens, Roosters, Chicks, Ducks). The truck holds ${CM.TRUCK} loads.</li><li>End the season: pay the bills (feed from the neighbour if you are short, the vet, bedding, the land). Skip what you can't afford; the birds named pay for it.</li><li>Night: predators, feeding, laying (into the nest boxes, for the morning), the coops get dirtier, hatching, growing up. Every Summer night, the county fair.</li></ol>`;
  // ---------- milestones, the farm's story, run-down farms for sale ----------
  function milestonesSheet() {
    const s = st(), F = me(), P = CM.msProgress(s, F), n = P.filter(p => p.done != null).length;
    openSheet(() => `${closeBtn}<h2>🏅 Milestones</h2><p class="hint">${n} of ${P.length} done. A close one shows on the to-do list.</p><div class="mslist">${Object.keys(CM.MS_GROUPS).map(g => {
      const rows = P.filter(p => p.g === g); if (!rows.length) return '';
      return `<h3>${esc(CM.MS_GROUPS[g])}</h3>` + rows.map(p => p.done != null
        ? `<div class="ms done"><span class="mi">${p.i}</span><span class="mn">${esc(p.n)}</span><small>✓ ${esc(CM.when(p.done))}</small></div>`
        : `<div class="ms"><span class="mi">${p.i}</span><span class="mn">${esc(p.n)}</span><small>${p.v} of ${p.goal}</small><span class="msbar" aria-hidden="true"><i style="width:${Math.round(100 * p.v / p.goal)}%"></i></span></div>`).join('');
    }).join('')}</div>`);
  }
  function storySheet() {
    const s = st(), F = me(), R = CM.story(s, F);
    const bits = [`${R.eggs} eggs`, `${R.hatched} chicks hatched`, `${R.ribbons} ribbon${R.ribbons === 1 ? '' : 's'}${R.bis ? `, ${R.bis} Best in Show` : ''}`, `${R.contracts} contract${R.contracts === 1 ? '' : 's'} won`, `${R.ms} of ${R.msAll} milestones`].concat(R.fixed ? [`${R.fixed} run-down farm${R.fixed > 1 ? 's' : ''} fixed`] : []);
    const all = F.birds.concat(F.away ? F.away.birds || [] : []), gone = (F.graves || []).concat(F.away ? F.away.graves || [] : []);
    const pic = b => { const x = all.find(y => y.id === b.id) || gone.find(y => y.id === b.id); return x ? Draw.portrait(x.log ? x : ghost(x), 54) : ''; };
    openSheet(() => `${closeBtn}<div class="story"><h2>📖 ${esc(F.name)}: our story</h2><p class="lead">Year ${R.years}${s.eternal ? '' : ` of ${s.years}`}, ${esc(CM.seasonName(s.t))}. ${R.birds} birds on the farm${F.farm2 ? `, and ${esc(F.farm2.nm)}` : ''}. Worth $${R.worth}.</p>
      <p>${bits.map(esc).join(' · ')}. ${R.lost} lost along the way.</p>
      ${R.best.length ? `<h3>The best of them</h3><div class="best">${R.best.map(b => `<button class="brow" data-a="bird" data-id="${b.id}" type="button">${pic(b)}<span class="bi"><b>${esc(b.nm)}</b><small>${esc(cap(b.why))}: ${[b.rb ? `${b.rb} ribbon${b.rb === 1 ? '' : 's'}` : '', b.eg ? `${b.eg} eggs` : '', `${b.a} seasons`].filter(Boolean).join(', ')}${b.alive ? '' : ' 🕯️'}</small></span></button>`).join('')}</div>` : ''}
      <div class="card endlot">${Draw.lot(CM.homeLot(F), { mini: true, season: s.t % 4 })}</div></div>`);
  }
  function dealPreview(d) { return Draw.lot(Object.assign({ name: d.nm, graves: [], lot: {}, H: 6, birds: [] }, d.lot), { mini: true, season: st().t % 4 }); }
  function dealCards(s) {
    const L = (s.deals && s.deals.list) || [];
    return `<p class="hint">Poorly run, cheap. Fix the trouble and the land is worth $${CM.FARM2_LAND.fixed}, not $${CM.FARM2_LAND.run}. One extra farm at a time.</p>${L.map((d, i) => {
      if (d.sold || !d.lot) return '';
      const T = CM.TROUBLES[d.k], a = { t: 'buyFarm', i };
      return `<div class="deal card"><div class="dealpic">${dealPreview(d)}</div><div><h3>${T.i} ${esc(d.nm)}</h3><p><b>${esc(T.n)}.</b> ${esc(T.d)}</p><p>Fix: ${esc(T.fix)}.</p><p>${d.lot.birds.length} birds come with it.</p><button class="btn go" data-a="buyFarm" data-i="${i}" type="button" ${dis(a)}>Buy it: $${d.p}</button>${whyNot(a)}</div></div>`;
    }).join('') || '<p>Nothing for sale now. New offers come each Spring.</p>'}`;
  }
  function helpSheet() { openSheet(() => `${closeBtn}${HELP()}`); }
  function logSheet() { openSheet(() => `${closeBtn}<h2>Farm diary</h2>${st().ev.filter(e => e.f === ME && e.k !== 'end').slice(-60).reverse().map(e => `<div class="logl"><small>${CM.seasonName(e.t)} Y${CM.yearOf(e.t)}</small> ${esc(e.txt)}</div>`).join('')}`); }
  function pause() {
    U.paused = true; clearTimeout(U.timer); saveNow(); if (window.GameSave) GameSave.flush();
    const sheet = GameSave.pauseSheet({ title: 'Paused', text: 'Your farm is saved after every move.', resume: () => { U.paused = false; pump(); }, quit: () => { U.paused = false; saveNow(); GameSave.flush(); S = null; showTitle(); }, quitLabel: 'Save and quit' });
    try { const b = document.createElement('button'); b.className = 'btn ghost'; b.type = 'button'; b.textContent = 'End this game'; b.onclick = () => { if (confirm('End this game for good?')) { GameSave.closePause(); U.paused = false; GameSave.clearLocal(); S = null; showTitle(); } }; sheet.el.querySelector('.gs-btns').appendChild(b); } catch (e) { /* no extra button */ }
  }

  // ---------- the guided first season ----------
  const TOUR = [
    ['#top', 'How you win: be the farm worth the most after the last season. Your place and your worth are up here: tap them any time.'],
    ['#main', 'Your acre: road at the bottom, field at the top. Tap a bird to meet her, an empty square to build, or the egg basket on the coop to collect.'],
    ['#sub', 'What is coming tonight (red where it would get in), and your to-do list: tap a line to go there.'],
    ['#nav', 'Drive to Market once a season to sell eggs and buy feed. The Board has contracts and farms for sale.'],
    ['#endbar', 'Done? End the season: pay the bills, then watch the night.']
  ];
  function startTour() { U.tourAt = 0; tourStep(); }
  function tourStep() {
    const c = $('coach');
    if (U.tourAt < 0 || U.tourAt >= TOUR.length) { c.hidden = true; LS.set('cm.toured', true); U.tourAt = 99; document.querySelectorAll('.coachon').forEach(x => x.classList.remove('coachon')); return; }
    const [sel, txt] = TOUR[U.tourAt], el = document.querySelector(sel);
    c.hidden = false;
    c.innerHTML = `<div class="coachbox"><p>${esc(txt)}</p><div class="row"><button class="btn small ghost" data-a="tourEnd" type="button">Skip tour</button><button class="btn small go" data-a="tourNext" type="button">${U.tourAt === TOUR.length - 1 ? 'Got it' : 'Next'}</button></div></div>`;
    c.classList.toggle('top', sel === '#endbar' || sel === '#nav');
    document.querySelectorAll('.coachon').forEach(x => x.classList.remove('coachon'));
    if (el) el.classList.add('coachon');
  }

  // ---------- the end ----------
  function showEnd() {
    const s = st(); closeSheet();
    postResult(); LS.set('cm.toured', true);   // a whole game played: the next one starts without the first-game notes
    if (window.GameSave) GameSave.clearLocal();
    const F = me(), rows = s.final, place = rows.findIndex(r => r.f === ME), wp = CM.worthParts(F, s);
    const books = Object.keys(F.books).map(k => [k, F.books[k]]).sort((a, b) => b[1] - a[1]);
    const BOOK = { eggs: 'Eggs sold', birds: 'Birds sold', prizes: 'Fair prizes', feed: 'Feed', build: 'Building', stock: 'Birds bought', upkeep: 'Bedding and the vet', land: 'Land payments', farms: 'Run-down farms bought and sold', contracts: 'Contracts', help: 'Hired help' };
    $('app').hidden = true; const t = $('title'); t.hidden = false;
    const star = F.birds.slice().sort((a, b) => (b.rb.length - a.rb.length) || (b.eg - a.eg))[0];
    t.innerHTML = `<div class="wrap end">${Draw.logo(240)}<h1>${place === 0 ? 'You win the county!' : ['', 'Second place', 'Third place', 'Fourth place'][place]}</h1>
      <div class="card"><h3>Final worth</h3>${rows.map((r, i) => `<div class="fin ${r.f === ME ? 'me' : ''}"><span>${i + 1}. ${esc(s.farms[r.f].name)}</span><span>${r.ribbons} ribbon${r.ribbons === 1 ? "" : "s"}</span><b>$${r.score}</b></div><div class="finparts">${esc(CM.worthWords(CM.worthParts(s.farms[r.f], s)))}</div>`).join('')}
        <p class="hint">Worth = cash + every bird at today's market price + half what the buildings cost − anything owed on the land. Your birds: ${F.birds.length}, at $${wp.birds} today.</p></div>
      <div class="row"><button class="btn go big" data-a="setup" type="button">New game</button></div>
      <div class="card endlot">${Draw.lot(F, { mini: true, season: (s.end - 1) % 4 })}</div>
      ${star ? `<div class="card"><h3>The star of the farm</h3><div class="brow">${Draw.portrait(star, 60)}<span class="bi"><b>${esc(star.nm)}</b><small>${star.eg ? `${star.eg} eggs` : ''}${star.eg && star.rb.length ? ', ' : ''}${star.rb.length ? `${star.rb.length} ribbon${star.rb.length > 1 ? 's' : ''}` : ''}. ${esc(cap(star.log[0] ? star.log[0][1] : ''))}.</small></span></div></div>` : ''}
      <div class="card"><h3>Your flock at the end</h3>${F.birds.length ? `<div class="birdgrid">${F.birds.map(b => `<div class="bchip">${Draw.portrait(b, 44)}<small>${esc(b.nm)}${b.rb.length ? ' 🎀' : ''}</small></div>`).join('')}</div>` : '<p>Nobody is left.</p>'}</div>
      ${F.graves.length ? `<div class="card memorial"><h3>In memory</h3>${F.graves.map((g, i) => graveRow(g, i)).join('')}</div>` : ''}
      <div class="card"><h3>Your books</h3>${books.map(([k, v]) => `<div class="fin"><span>${esc(BOOK[k] || cap(k))}</span><b class="${v < 0 ? 'neg' : ''}">${v < 0 ? '−' : '+'}$${Math.abs(v)}</b></div>`).join('')}
        <p class="hint">${F.stats.eggs} eggs laid, ${F.stats.hatched} chicks hatched, ${F.stats.lost} birds lost, ${F.stats.stopped} predators stopped and ${F.stats.caught} caught.</p></div>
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
      <p class="sub">One acre by the road, a field full of foxes behind it, and a flock where every hen has a name. Build your coops and runs, keep them fed and safe, sell eggs to get by, and take your best bird to the county fair. You against 2 or 3 neighbouring farms.</p>
      <p class="goal">🏆 <b>How you win:</b> after the last season, the farm worth the most wins. Worth is your cash, your birds and half your buildings.</p>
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
      <div class="hint">Neighbouring farms</div><div class="seg">${[2, 3].map(n => `<button type="button" data-a="opt" data-k="rivals" data-v="${n}" aria-pressed="${o.rivals === n}"><b>${n} rivals</b></button>`).join('')}</div>
      <div class="hint">How long?</div><div class="seg">${[[2, 'Short', '2 years · 20 min'], [3, 'Standard', '3 years · 30 min'], [4, 'Long', '4 years · 40 min']].map(([y, n, d]) => `<button type="button" data-a="opt" data-k="years" data-v="${y}" aria-pressed="${o.years === y}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>
      <div class="seg"><button type="button" data-a="opt" data-k="years" data-v="0" aria-pressed="${o.years === 0}"><b>Eternal · no last season</b><small>just raise your chickens, year after year</small></button></div>
      <p class="hint">You start with $70, one coop with three runs, six hens and a rooster.</p>
      <p class="goal">🏆 ${o.years ? `<b>The farm worth the most after Winter of year ${o.years} wins.</b> Worth is your cash, your birds and half your buildings.` : '<b>Eternal has no winner</b> and no last season: just your flock, year after year.'}</p>
      <button class="btn go big" data-a="begin" type="button">Start farming</button></div>`;
  }
  function begin() {
    const nm = (($('nm') && $('nm').value) || '').trim() || 'Sunny Side Farm';
    U.setup.name = nm;
    const old = window.GameSave && GameSave.loadLocal && GameSave.loadLocal();
    if (old && old.payload && old.payload.st && !old.payload.st.over && old.payload.st.v === 3 && !confirm('You have a saved game on this device. A new one replaces it.')) return;
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) & 0x7fffffff;
    const ns = CM.newGame(seed, U.setup.years ? { years: U.setup.years, farms: U.setup.rivals + 1, name: nm, meLast: true } : { eternal: true, farms: U.setup.rivals + 1, name: nm, meLast: true });
    S = { st: ns, seen: 0, asked: [], first: !LS.get('cm.toured', false), gseen: [], cel: [] }; U.posted = ''; U.tab = 'lot'; U.q = {}; U.queue = []; U.skip = false; U.working = null; U.skipBills = [];
    showApp();
    U.queue = ns.ev.filter(e => e.big).slice();
    S.seen = ns.evN; rivals(); saveNow(); render(); pump();
  }
  function resume(sv) {
    try {
      const p = sv.payload; if (!p || !p.st) throw new Error('empty save');
      if (p.st.v !== 4) { alert('That save is from the old version of Chicken Math and can\'t be continued. Start a new farm!'); GameSave.clearLocal(); showTitle(); return; }
      S = { st: p.st, seen: p.st.evN, asked: p.asked || [], todo: p.todo || null, first: !!p.first, gseen: p.gseen || [], cel: p.cel || [], board: p.board || '', wp: p.wp || {} }; U.queue = []; U.skip = false; U.working = null; U.tab = 'lot'; U.paused = false; U.skipBills = [];
      showApp(); render(); pump();
    } catch (e) { console.warn(e); alert('That save could not be read.'); }
  }
  function showApp() { $('title').hidden = true; $('app').hidden = false; }

  // ---------- one listener for every tap ----------
  document.addEventListener('click', e => {
    if (cardKey && !e.target.closest('#hovercard') && !e.target.closest('[data-a="info"]')) hideCard();
    if (U.hold && performance.now() < U.hold) return;   // a chore has just closed: taps meant for it must not land on the lot
    const t = e.target.closest('[data-a]'); if (!t || t.disabled) return;
    const d = t.dataset, a = d.a, num = x => x == null || x === '' ? null : +x;
    switch (a) {
      case 'tab': U.tab = d.tab; closeSheet(); render(); toTop(); break;
      case 'next': clearTimeout(U.timer); U.animating = false; pump(); break;
      case 'skip': skipAll(); break;
      case 'standing': if (S) standingSheet(); break;
      case 'why': if (S && window.CMTell) { hideCard(); let g = null; try { g = JSON.parse(d.arg || 'null'); } catch (x) { /* no argument */ } whyOpen(d.topic, g, 1); } break;
      case 'whyNext': if (S && U.why) whyOpen(U.why.topic, U.why.arg, U.why.n + 1); break;
      case 'whyClose': $('why').hidden = true; $('why').innerHTML = ''; U.why = null; break;
      case 'pack': { const ent = CM.entriesOf(me()), ids = Object.keys(CM.CLASSES).map(c => ent[c]).filter(Boolean).map(b => b.id); if (ids.length) act({ t: 'enter', ids }, true); break; }
      case 'rival': if (S) { hideCard(); rivalSheet(num(d.f)); } break;
      case 'myWorth': U.tab = 'rivals'; closeSheet(); render(); toTop(); break;
      case 'end': if (myTurn()) { U.skipBills = []; billsSheet(); } break;
      case 'bill': { const i = U.skipBills.indexOf(d.id); if (i >= 0) U.skipBills.splice(i, 1); else U.skipBills.push(d.id); billsSheet(); break; }
      case 'payEnd': { const skip = U.skipBills.filter(id => CM.bills(st(), me()).some(x => x.id === id)); closeSheet(); act({ t: 'end', skip }); break; }
      case 'tile': if (S && !U.night) tileSheet(d.k); break;
      case 'ctrSign': act({ t: 'sign', k: d.k }, true); break;
      case 'bird': if (S && !U.night) birdSheet(num(d.id)); break;
      case 'grave': if (d.i != null) graveCard(num(d.i)); else birdSheet(num(d.id)); break;
      case 'graveyard': graveyardSheet(); break;
      case 'threat': { const i = CM.threats(st(), me()).findIndex(x => x.k === d.k); if (i >= 0) threatCard(i); break; }
      case 'threatI': if (d.all) { if (S) threatsSheet(); } else threatCard(num(d.i)); break;   // "+2 more" opens the list of them
      case 'threats': if (S) threatsSheet(); break;
      case 'build': { const x = { t: 'build', k: d.k, at: d.at }; if (d.own) x.own = d.own; const was = S.st; if (act(x)) { pulseTile(d.at, 'good'); undoable(was); } break; }
      case 'up': { const was = S.st, ok = act({ t: 'up', k: d.k, at: d.at }, true); if (ok && d.k === 'repair' && window.CMSound) CMSound.play('mend'); if (ok) undoable(was); break; }
      case 'undo': undo(); break;
      case 'tracks': act({ t: 'tracks' }, true); break;
      case 'train': act({ t: 'train' }, true); break;
      case 'animal': if (d.k && !U.night) { if (S && me().trip) act({ t: 'animal', k: d.k }); else animalCard(d.k); } break;
      case 'tractorPick': U.tractorFrom = d.k; closeSheet(); render(); toast({ txt: 'Tap an empty square to move the tractor to fresh grass.' }); break;
      case 'tractorTo': { const x = { t: 'tractor', at: d.at, to: d.to }; U.tractorFrom = null; if (act(x)) pulseTile(d.to, 'good'); break; }
      case 'clear': if (confirm('Clear it away? You get nothing back.')) act({ t: 'clear', at: d.at }); break;
      case 'land': if (confirm(`Buy the back strip of the field for $${CM.STRIP_P}? Your lot grows 2 rows toward the field.`)) act({ t: 'land' }); break;
      case 'pet': act({ t: 'pet', id: num(d.id) }, true); break;
      case 'sit': act({ t: 'sit', id: num(d.id), n: num(d.n), lot: d.lot }, true); break;
      case 'inc': act({ t: 'inc', at: d.at, n: num(d.n), lot: d.lot }, true); break;
      case 'sellHatch': act({ t: 'sellHatch', kind: d.kind, dz: 1 }); break;
      case 'sellColour': act({ t: 'sellColour', kind: d.kind, dz: 1 }); break;
      case 'stall': { const a = { t: 'stall', what: d.what }; if (d.id) a.id = num(d.id); if (d.n) a.n = num(d.n); if (d.to) a.to = num(d.to); act(a); break; }
      case 'mother': act({ t: 'mother', id: num(d.id), ids: d.ids.split(',').map(Number) }, true); break;
      case 'chickTo': U.chickTo = d.id ? num(d.id) : null; render(); break;
      case 'btab': U.btab = d.btab; render(); break;
      case 'keep': act({ t: 'keep', id: num(d.id) }, true); break;
      case 'school': { const a = { t: 'school', what: d.what, ids: d.ids ? d.ids.split(',').map(Number) : [num(d.id)] }; if (d.lesson) a.lesson = d.lesson; act(a, true); break; }
      case 'schoolPick': { const id = num(d.id), i = U.schoolSel.indexOf(id); if (i >= 0) U.schoolSel.splice(i, 1); else U.schoolSel.push(id); render(); break; }
      case 'schoolSel': U.schoolSel = d.v === 'all' ? me().birds.filter(b => b.s === 'c' && !CM.isDuck(b)).map(b => b.id) : []; render(); break;
      case 'schoolDo': { const F = me(), sel = F.birds.filter(b => b.s === 'c' && !CM.isDuck(b) && (U.schoolSel || []).indexOf(b.id) >= 0); let ids; if (d.what === 'sex') ids = sel.filter(b => !b.sx); else if (d.what === 'vax') ids = sel.filter(b => !b.vx); else { const L = CM.LESSONS[d.lesson]; ids = sel.filter(b => b.sx === L.sx && !b.les && !CM.has(b, L.q)); } const a = { t: 'school', what: d.what, ids: ids.map(b => b.id) }; if (d.lesson) a.lesson = d.lesson; act(a, true); break; }
      case 'processAsk': processAsk(num(d.id)); break;
      case 'process': act({ t: 'process', id: num(d.id) }); break;
      case 'move': act({ t: 'move', ids: [num(d.id)], to: d.to }, true); break;
      case 'rename': { const b = birdById(num(d.id)); if (!b) break; const n = prompt(`A new name for ${b.nm}:`, b.nm); if (n && n.trim() && n.trim() !== b.nm) act({ t: 'name', id: b.id, nm: n.trim() }, true); break; }
      case 'go': if (!d.sure && goAsk()) break; if (act({ t: 'go' })) { U.tab = 'market'; render(); } break;
      case 'goCollect': closeSheet(); if (myTurn() && !me().trip) Chores.eggs(d.k); break;
      case 'driveHome': if (act({ t: 'back' })) { U.tab = 'lot'; render(); } break;
      case 'sellEggs': act({ t: 'sellEggs', dz: U.q.dz }); break;
      case 'sellAllEggs': act({ t: 'sellEggs', dz: sellableDz(me()) }); break;
      case 'sellAsk': sellAsk(num(d.id)); break;
      case 'sellBird': act({ t: 'sellBirds', ids: [num(d.id)] }); break;
      case 'buyFeed': act({ t: 'buy', item: 'feed', n: U.q.bags }); break;
      case 'buy': { const a = { t: 'buy', item: d.item, breed: d.breed, n: num(d.n) }; if (d.to) a.to = num(d.to); act(a); break; }
      case 'q': { const v = (U.q[d.key] || 0) + num(d.d); U.q[d.key] = Math.max(num(d.min), Math.min(num(d.max), v)); render(); break; }
      case 'enter': fairPick(d.c, num(d.id)); break;
      case 'fgPlay': if (window.CMFair) CMFair.play(d.g); break;
      case 'guideOk': if (window.CMGuide) { CMGuide.ok(d.id); saveNow(); render(); } break;
      case 'guide': if (window.CMGuide) { CMGuide.toggle(); saveNow(); menuSheet(); render(); } break;
      case 'menu': menuSheet(); break;
      case 'help': helpSheet(); break;
      case 'log': logSheet(); break;
      case 'todoOpen': U.todoOpen = !U.todoOpen; render(); break;
      case 'petsSheet': petsSheet(); break;
      case 'petBest': { for (const b of petPicks(me())) if (!act({ t: 'pet', id: b.id }, true)) break; if (U.sheet) U.sheet(); break; }
      case 'helpers': helpersSheet(); break;
      case 'milestones': hideNews(); milestonesSheet(); break;
      case 'story': storySheet(); break;
      case 'deals': boardAt('farmsale'); break;
      case 'advice': U.advOpen = !U.advOpen; render(); break;
      case 'toCard': { const e = $(d.to); if (e) e.scrollIntoView({ block: 'start' }); break; }
      case 'family': familySheet(num(d.id)); break;
      case 'famMove': { const h = birdById(num(d.id)); if (h) act({ t: 'move', ids: [h.id].concat(CM.youngOf(me(), h).map(b => b.id)), to: d.to }); break; }
      case 'famPen': if (act({ t: 'build', k: 'pen', at: d.at, id: num(d.id) })) { U.tab = 'lot'; render(); pulseTile(d.at, 'good'); } break;
      case 'settle': act({ t: 'settle', id: num(d.id) }); break;
      case 'unbrood': act({ t: 'unbrood', id: num(d.id) }); break;
      case 'plan': act({ t: 'plan', hatch: d.on === '1' }); break;
      case 'quickSell': case 'famSell': case 'groupSell': case 'pickSell': {
        const ids = d.ids.split(',').map(Number).filter(id => me().birds.some(b => b.id === id)); if (!ids.length) break;
        if (!me().trip && !d.sure && goAsk(a, d.ids)) break;
        if (!me().trip && !act({ t: 'go' })) break;
        if (act({ t: 'sellBest', ids })) { U.picked = []; U.flockSel = false; U.tab = 'market'; closeSheet(); render(); }
        break;
      }
      case 'buyFarm': if (act({ t: 'buyFarm', i: num(d.i) })) { U.tab = 'lot'; render(); } break;
      case 'farm': if ((me().at || 0) !== (d.to == null ? 1 - (me().at || 0) : num(d.to))) { U.tab = 'lot'; act({ t: 'farm' }); } break;
      case 'drain': act({ t: 'drain', at: d.at }); break;
      case 'seed': act({ t: 'seed', at: d.at }); break;
      case 'haul': act({ t: 'haul', ids: [num(d.id)] }); break;
      case 'sellFarm': if (confirm(`Sell ${me().farm2.nm} for $${CM.farm2Value(st(), me())}? Its birds and buildings go with it.`)) { U.tab = 'lot'; act({ t: 'sellFarm' }); } break;
      case 'hire': act({ t: 'hire', k: d.k }, true); break;
      case 'fire': { const x = CM.helpOf(me(), d.k); if (x && confirm(`Let ${x.nm} go? They leave tonight with no wage.`)) act({ t: 'fire', k: d.k }, true); break; }
      case 'helper': helperCard(d.k); break;
      case 'mark': { const b = birdById(num(d.id)); if (b) act({ t: 'mark', ids: [b.id], on: !b.fs }, true); break; }
      case 'price': priceSheet(num(d.id)); break;
      case 'setPrice': act({ t: 'mark', ids: [num(d.id)], on: true, p: num(d.p) }, true); break;
      case 'buyBird': { const a = { t: 'buyBird', from: num(d.from), id: num(d.id) }; if (d.to) a.to = num(d.to); hideCard(); act(a); break; }
      case 'info': toggleCard(t); break;
      case 'flockSel': U.flockSel = !U.flockSel; U.picked = []; render(); break;
      case 'pick': { const id = num(d.id), i = U.picked.indexOf(id); if (i >= 0) U.picked.splice(i, 1); else U.picked.push(id); render(); break; }
      case 'pickNone': U.picked = []; render(); break;
      case 'moveSel': { const ids = me().birds.filter(b => U.picked.indexOf(b.id) >= 0 && b.s !== 'c').map(b => b.id); if (ids.length && act({ t: 'move', ids, to: d.to })) { U.picked = []; render(); } break; }
      case 'markSel': { if (U.picked.length && act({ t: 'mark', ids: U.picked.slice(), on: d.on === '1' })) { U.picked = []; U.flockSel = false; render(); } break; }
      case 'sellMarked': { const ids = me().birds.filter(b => b.fs).map(b => b.id); if (ids.length) act({ t: 'sellBest', ids }); break; }
      case 'usual': { for (const a of usualPlan(S.st).acts) if (!act(a, true)) break; break; }
      case 'words': wordsSheet(); break;
      case 'buyFeedNeed': act({ t: 'buy', item: 'feed', n: num(d.n) }); break;
      case 'todo': goTodo(num(d.i)); break;
      case 'morning': morningSheet(); break;
      case 'recent': recentSheet(); break;
      case 'fast': LS.set('cm.fast', !fastBots()); menuSheet(); break;
      case 'autoCollect': LS.set('cm.autoCollect', !LS.get('cm.autoCollect', false)); menuSheet(); break;
      case 'eggs': if (S && !U.night && myTurn()) { if (me().trip) toast({ txt: 'You are at the market. Drive home first.', warn: true }); else Chores.eggs(d.k); } break;
      case 'collectAll': act({ t: 'collect', how: 'all' }, true); break;
      case 'cleanGame': if (S && !U.night && myTurn()) Chores.clean(d.k); break;
      case 'cleanCrew': if (act({ t: 'clean', k: d.k, how: 'crew' }) && window.CMSound) CMSound.play('splash'); break;
      case 'tour': closeSheet(); startTour(); break;
      case 'tourNext': U.tourAt++; tourStep(); break;
      case 'tourEnd': U.tourAt = TOUR.length; tourStep(); break;
      case 'pause': closeSheet(); pause(); break;
      case 'savequit': closeSheet(); saveNow(); if (window.GameSave) GameSave.flush(); S = null; clearTimeout(U.timer); showTitle(); break;
      case 'endgame': if (confirm('End this game for good?')) { closeSheet(); if (window.GameSave) GameSave.clearLocal(); S = null; clearTimeout(U.timer); showTitle(); } break;
      case 'close': closeSheet(); if (S) render(); break;
      case 'setup': showSetup(); break;
      case 'opt': U.setup.name = ($('nm') && $('nm').value) || U.setup.name; U.setup[d.k] = num(d.v); showSetup(); break;
      case 'begin': begin(); break;
      case 'title': S = null; showTitle(); break;
    }
  });
  document.addEventListener('toggle', e => { const k = e.target && e.target.dataset && e.target.dataset.fold; if (k) { U.fold = U.fold || {}; U.fold[k] = e.target.open; } }, true);
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') { closeSheet(); render(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) { closeSheet(); render(); } });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"][data-a]')) { e.preventDefault(); e.target.click(); } });

  showTitle();
  if (window.GameSave && GameSave.wantsResume && GameSave.wantsResume()) { const sv = GameSave.loadLocal(); if (sv && sv.payload && sv.payload.st) resume(sv); }
  window.CM_UI = { get S() { return S; }, act, render, skipAll, U, billsSheet, closeSheet, myTurn, tileSheet, showBig, milestonesSheet, storySheet };
})();
