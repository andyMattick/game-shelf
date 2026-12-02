/* Outlaw Trail — the screens and the controls. The run state lives in S.st; every change goes through OT.apply (or
 * OTScene.order / step inside the action scenes), then the screen is drawn again from the state. */
(function () {
  'use strict';
  const OT = window.OT, Sc = window.OTScene, Bots = window.OTBots, C = window.OTContent, Art = window.OTArt, Rn = window.OTRender, Snd = window.OTSound, Saves = window.GameSave;
  const $ = q => document.querySelector(q), esc = Rn.esc;
  const money = n => '$' + Math.round(n).toLocaleString();
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const Col = window.OTCollection;
  const S = { st: null, gang: 'quiet', char: store.get('ot:char', 'nobodies'), mchar: store.get('ot:mchar', 'county'), mode: 'solo', followId: null, groups: {}, lastNum: null, paused: false, autoPause: store.get('ot:autoPause', true), raf: 0, acc: 0, last: 0, saveT: 0, hudT: 0, armed: null, follow: true, screen: null, travelling: false };
  let R = null;
  const VSU = () => window.OTVsUI && window.OTVsUI.on() ? window.OTVsUI : null; // 1-v-1 online (vs.js)

  // ---------- small helpers ----------
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
  const pf = (o, opt) => `<div class="pf">${Art.portrait(o.look, Object.assign({ role: o.role, label: o.name, mood: o.status !== 'ok' ? 'hurt' : o.hp < o.maxHp ? 'hurt' : 'calm' }, opt || {}))}</div>`;
  const pips = (n, max) => `<span class="pips" aria-label="${n} of ${max} wounds left">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? '' : 'off'}"></i>`).join('')}</span>`;
  const short = o => o.name.split(' ')[0] + ' ' + o.name.split(' ').slice(-1)[0][0] + '.';
  const fullName = o => o.nick ? `${o.name.split(' ')[0]} "${o.nick}" ${o.name.split(' ').slice(1).join(' ')}` : o.name;
  const alive = () => S.st.crew.filter(o => o.status === 'ok');
  function overlay(html, cls) { const o = document.createElement('div'); o.className = 'overlay'; o.innerHTML = `<div class="card paper ${cls || ''}" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(o); o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-close]')) o.remove(); }); return o; }

  // ---------- save ----------
  function save() {
    const st = S.st; if (!st) return;
    checkRun(st);
    if (VSU()) return VSU().save();
    if (st.phase === 'over') { Saves.clearLocal(); return; }
    Saves.saveLocal({ v: 1, st }, { label: `${st.gangName}`, detail: `${money(st.cash)} of ${money(st.goal)} · ${st.jobsDone} jobs · heat ${st.heat}` });
  }
  function resume(payload) {
    if (payload && payload.solom && window.OTVsUI) return window.OTVsUI.resumeSolo(payload.solom);
    if (!payload || !payload.st) return;
    S.st = OT.migrate(payload.st); S.paused = !!payload.st.scene; Snd.unlock(); show();
    if (S.st.scene) toast('Paused where you left off. Space (or ▶) to go.');
  }

  // ---------- title ----------
  // ---------- the collection: pick cards, the collection sheet, unlock toasts ----------
  const lawPf = (id, opt) => Art.portrait(C.LAWMEN[id].look, Object.assign({ star: true, label: C.LAWMEN[id].name, bg: '#d9c3a0', bg2: '#8a6a4a' }, opt || {}));
  // the three faces of a named gang (drifters get a face from a fixed seed)
  function charFaces(id) {
    const X = C.OUTLAWS[id];
    const demo = OT.newRun({ seed: 11 + id.length * 17, char: id, gang: 'random' });
    return demo.crew.map(o => ({ look: o.look, role: X.riders ? o.role : null, name: X.riders ? o.name : 'A drifter' }));
  }
  function charCard(id, pressed, side) {
    const out = side !== 'law', X = out ? C.OUTLAWS[id] : C.LAWMEN[id], open = Col.has(out ? 'out' : 'law', id);
    const faces = out ? (charFaces(id) || [0, 1, 2].map(i => ({ look: OT.newRun({ seed: 3 + i * 5, gang: 'quiet' }).crew[i].look, role: null, name: 'A drifter' }))) : [{ look: X.look, name: X.name }];
    const pics = faces.map(f => `<div>${out ? Art.portrait(f.look, { role: open ? f.role : null, label: open ? f.name : 'Locked', sil: !open }) : lawPf(id, { label: open ? X.name : 'Locked', sil: !open })}</div>`).join('');
    return `<button class="ch ${open ? '' : 'locked'}" data-${out ? 'char' : 'mchar'}="${id}" aria-pressed="${!!pressed}" ${open ? '' : 'aria-disabled="true"'} title="${esc(open ? X.name : 'Locked: ' + X.unlock.text)}">
      ${open ? '' : '<span class="lock" aria-hidden="true">🔒</span>'}<div class="faces" ${out ? '' : 'style="max-width:60px"'}>${pics}</div><b>${esc(open ? X.name : out ? 'An unknown gang' : 'An unknown lawman')}</b>
      <small>${open ? esc(out ? (X.quirk.text.split(':')[0]) : (X.title || '')) : esc(X.unlock.text)}</small></button>`;
  }
  function colCount() { const a = Col.unlocked('out').length + Col.unlocked('law').length, b = C.OUTLAW_IDS.length + C.LAWMAN_IDS.length; const el = $('#colCount'); if (el) el.textContent = `${a}/${b}`; }
  function collection(tab) {
    tab = tab || (S.mode === 'marshal' ? 'law' : 'out');
    const out = tab === 'out', ids = out ? C.OUTLAW_IDS : C.LAWMAN_IDS;
    const cards = ids.map(id => {
      const X = out ? C.OUTLAWS[id] : C.LAWMEN[id], open = Col.has(out ? 'out' : 'law', id);
      const faces = out ? charFaces(id) : null;
      const pics = out ? (faces ? faces.map(f => `<div>${Art.portrait(f.look, { role: open ? f.role : null, label: open ? f.name : 'Locked', sil: !open })}</div>`).join('') : '<div>' + Art.portrait(OT.newRun({ seed: 3, gang: 'quiet' }).crew[0].look, { label: 'A drifter' }) + '</div>') : `<div>${lawPf(id, { sil: !open })}</div>`;
      if (!open) return `<div class="colCard locked"><div class="faces">${pics}</div><h3>🔒 ${out ? 'An unknown gang' : 'An unknown lawman'}</h3><p class="hintL"><b>To unlock:</b> ${esc(X.unlock.text)}</p></div>`;
      return `<div class="colCard"><div class="faces">${pics}</div><h3>${esc(X.name)}</h3><small>${esc(out ? X.leader + ' · ' + X.years : X.title + ' · ' + X.years)}</small><p style="margin:0">${esc(X.bio)}</p>
        <ul>${X.perks.map(p => `<li>${esc(p)}</li>`).join('')}</ul><div class="q"><b>Quirk.</b> ${esc(out ? X.quirk.text : X.quirk)}</div>${X.unlock ? `<small>Unlocked: ${esc(X.unlock.text)}</small>` : '<small>Open from the start.</small>'}</div>`;
    }).join('');
    const o = overlay(`<div class="row"><h2 style="margin:0">The collection</h2><span class="grow"></span><button class="btn small" data-close>Close</button></div>
      <p class="muted" style="margin:4px 0">Named gangs and lawmen, unlocked by what you pull off in your runs, like FTL's ships. They stay unlocked on this device.</p>
      <div class="colTabs"><button class="chip" data-tab="out" aria-pressed="${out}">🤠 Outlaws (${Col.unlocked('out').length}/${C.OUTLAW_IDS.length})</button><button class="chip" data-tab="law" aria-pressed="${!out}">⭐ Lawmen (${Col.unlocked('law').length}/${C.LAWMAN_IDS.length})</button></div>
      <div class="colGrid">${cards}</div>`, 'wide');
    o.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { o.remove(); collection(b.dataset.tab); });
    return o;
  }
  // a newly unlocked gang or lawman: a banner across the top, one after another
  const unlockQ = [];
  function unlocked(list) {
    for (const u of list || []) unlockQ.push(u);
    if (unlocked.busy || !unlockQ.length) return;
    const u = unlockQ.shift(), el = $('#unlock'); unlocked.busy = true;
    const pic = u.side === 'out' ? (charFaces(u.id) || [{ look: OT.newRun({ seed: 3, gang: 'quiet' }).crew[0].look }])[0] : null;
    el.innerHTML = `<div class="pf">${u.side === 'out' ? Art.portrait(pic.look, { label: u.name }) : lawPf(u.id)}</div><div><small>${u.side === 'out' ? 'New gang unlocked' : 'New lawman unlocked'}</small><b>${esc(u.name)}</b><small>${esc(u.why)}</small></div>`;
    el.classList.add('on'); Snd.cash && Snd.cash(); colCount();
    setTimeout(() => { el.classList.remove('on'); setTimeout(() => { unlocked.busy = false; unlocked(); }, 500); }, 4200);
  }
  // check a gang's run for unlocks (the human is the gang: solo, or the gang's device in 1-v-1)
  function checkRun(st) { if (st && !st.solomBot) unlocked(Col.checkRun(st)); }

  function setMode(m) {
    S.mode = m; const vs = m === 'vs', mar = m === 'marshal';
    $('#modeSolo').setAttribute('aria-pressed', m === 'solo'); $('#modeMarsh').setAttribute('aria-pressed', mar); $('#modeVs').setAttribute('aria-pressed', vs);
    $('#soloBox').classList.toggle('hidden', vs); $('#onlineStart').classList.toggle('hidden', !vs);
    $('#startBtn').textContent = mar ? 'Pin on the badge' : 'Ride out';
    title();
  }
  function title() {
    S.screen = 'title'; stopLoop(); Snd.ambient(null); hideCoach(true); $('#coachLine').classList.add('hidden'); $('#coachLineS').classList.add('hidden'); hideCard();
    $('#title').classList.remove('hidden'); $('#run').classList.add('hidden'); $('#scene').classList.add('hidden'); $('#ev').classList.add('hidden');
    if (!Col.has('out', S.char)) S.char = 'nobodies'; if (!Col.has('law', S.mchar)) S.mchar = 'county';
    const mar = S.mode === 'marshal', vs = S.mode === 'vs';
    $('#gangPick').textContent = mar ? 'Pick your Marshal' : vs ? 'Pick your gang and your Marshal (whichever side you play)' : 'Pick your gang';
    $('#charPick').classList.toggle('hidden', mar); $('#lawPick').classList.toggle('hidden', !mar && !vs);
    $('#charPick').innerHTML = C.OUTLAW_IDS.map(id => charCard(id, S.char === id, 'out')).join('');
    $('#lawPick').innerHTML = C.LAWMAN_IDS.map(id => charCard(id, S.mchar === id, 'law')).join('');
    document.querySelectorAll('[data-char]').forEach(b => b.onclick = () => { const id = b.dataset.char; if (!Col.has('out', id)) { Snd.click(); return toast('Locked: ' + C.OUTLAWS[id].unlock.text); } S.char = id; store.set('ot:char', id); Snd.click(); title(); if (window.OTVsUI && window.OTVsUI.picked) window.OTVsUI.picked(); });
    document.querySelectorAll('[data-mchar]').forEach(b => b.onclick = () => { const id = b.dataset.mchar; if (!Col.has('law', id)) { Snd.click(); return toast('Locked: ' + C.LAWMEN[id].unlock.text); } S.mchar = id; store.set('ot:mchar', id); Snd.click(); title(); if (window.OTVsUI && window.OTVsUI.picked) window.OTVsUI.picked(); });
    const classic = !mar && S.char === 'nobodies';
    $('#classicHead').classList.toggle('hidden', !classic); $('#gangs').classList.toggle('hidden', !classic);
    colCount();
    const box = $('#gangs'); box.innerHTML = '';
    const opts = Object.entries(OT.GANGS).concat([['random', { name: 'A random gang', roles: ['?', '?', '?'], text: 'Three drifters, any roles. Make it work.' }]]);
    for (const [id, g] of opts) {
      const b = document.createElement('button'); b.className = 'gang'; b.setAttribute('aria-pressed', S.gang === id);
      const demo = OT.newRun({ seed: 7 + id.length * 13, gang: id === 'random' ? 'quiet' : id });
      b.innerHTML = `<b>${esc(g.name)}</b><div class="faces">${demo.crew.map(o => `<div>${Art.portrait(o.look, { role: id === 'random' ? null : o.role, label: o.name, mask: id === 'hard' })}</div>`).join('')}</div>
        <p>${g.roles.filter(r => r !== '?').map(r => C.ROLES[r].icon + ' ' + C.ROLES[r].name).join(', ') || 'Any three roles'}</p><p>${esc(g.text)}</p>`;
      b.onclick = () => { S.gang = id; Snd.click(); title(); };
      box.appendChild(b);
    }
    cont.render();
  }
  function startRun(gang, seed, char) {
    char = char || 'nobodies';
    const go = () => { Snd.unlock(); Saves.clearLocal(); S.st = OT.newRun({ seed: seed, gang, char }); S.paused = false; save(); show(); };
    if (Saves.loadLocal()) { const o = overlay(`<h2>Start a new run?</h2><p>Your saved run on this device will be thrown away.</p><div class="row"><span class="grow"></span><button class="btn" data-close>Keep it</button><button class="btn go" id="ny">Start new</button></div>`); o.querySelector('#ny').onclick = () => { o.remove(); go(); }; return; }
    go();
  }

  // ---------- the run (between jobs) ----------
  function act(a) {
    if (VSU()) return VSU().act(a);
    try { OT.apply(S.st, a); } catch (e) { toast(e.message); return false; }
    save(); show(); return true;
  }
  function show() {
    const st = S.st; if (!st) return title();
    $('#title').classList.add('hidden');
    if (st.phase === 'heist' || st.phase === 'chase') return enterScene();
    stopLoop();
    $('#scene').classList.add('hidden'); $('#run').classList.remove('hidden');
    hud();
    const v = $('#view'); v.scrollTop = 0;
    if (st.phase === 'over') { Snd.ambient(null); v.innerHTML = overHTML(); bindOver(); }
    else if (st.phase === 'travel') { Snd.ambient('wind'); v.innerHTML = travelHTML(); bindTravel(); }
    else if (st.phase === 'plan') { Snd.ambient('wind'); v.innerHTML = planHTML(); bindPlan(); }
    else if (st.phase === 'hideout') { Snd.ambient('crickets'); v.innerHTML = hideoutHTML(); bindHideout(); }
    else if (st.phase === 'town') { Snd.ambient('piano'); v.innerHTML = townHTML(); bindTown(); }
    if (VSU()) VSU().decorate(v);
    eventCard(); spoilsCard(); hideCard(); $('#chkPop').classList.add('hidden'); explainShow();
  }
  function hud() {
    const st = S.st, m = st.marshal, h = OT.here(st);
    const gap = h.col - st.front;
    $('#hud').innerHTML = `
      <div class="stat stashStat"><small>Stash (goal ${money(st.goal)})</small><b id="stashNum">${hm(S.shownCash != null ? S.shownCash : st.cash)}</b><div class="bar"><i style="width:${Math.min(100, 100 * st.cash / st.goal)}%"></i></div></div>
      ${st.pendingLoot ? `<div class="stat"><small>Loot to fence</small><b>${money(st.pendingLoot)}</b></div>` : ''}
      <div class="stat"><small>Heat (how hard they hunt)</small><b>${st.heat}</b><div class="bar heat"><i style="width:${st.heat}%"></i></div></div>
      <div class="stat"><small>Notoriety · reward</small><b>${st.notor} · ${money(OT.reward(st))}</b></div>
      <div class="stat"><small>Jobs · day</small><b>${st.jobsDone} · ${st.jumps + st.days + st.jobsDone}</b></div>
      <div class="stat frontStat"><small>The Marshal's front</small><b style="color:${gap < 1.2 ? '#ff8a6a' : gap < 2.5 ? '#ffd08a' : '#bfe0a0'}">${gap <= 0 ? 'on you' : gap.toFixed(1) + ' days behind'}</b></div>
      <span class="grow"></span>
      <button class="btn small dark cardsBtn" id="cardsBtn" title="Your cards: the deck, the poker hand, charms, what hands pay">🂠 ${st.deck.length} · 🃏 ${(st.pocket || []).length}/5${(st.credits || []).length ? ` · ${st.credits.length} credit${st.credits.length > 1 ? 's' : ''}` : ''}</button>
      <button class="marsh" id="marshBtn" aria-label="The Marshal's notebook"><div class="pf">${Art.portrait(m.look, { star: true, label: m.name, bg: '#d9c3a0', bg2: '#8a6a4a' })}</div><span>${esc(m.name)}<br><small style="color:#d9b98a">${OT.pr(m, 'his', 'her')} notebook</small></span></button>
      <button class="btn small dark" id="menuBtn" aria-label="Menu">☰</button>`;
    $('#marshBtn').onclick = notebook; $('#menuBtn').onclick = menu; $('#cardsBtn').onclick = () => deckViewer('deck');
  }
  // a rider's gear slots: icons with uses; in town each one can go back to the stash
  function gearHTML(o, edit) {
    const n = OT.slots(o), out = [];
    for (let i = 0; i < n; i++) { const g = o.gear[i]; out.push(g ? `<span class="gs" title="${esc(C.GEAR[g.k].name + ': ' + C.GEAR[g.k].text)}">${C.GEAR[g.k].icon}<small>${esc(C.GEAR[g.k].name)}${g.n != null ? ' ×' + g.n : ''}</small>${edit ? `<button class="x" data-unequip="${o.id}" data-i="${i}" aria-label="Put the ${esc(C.GEAR[g.k].name)} in the stash">↩</button>` : ''}</span>` : '<span class="gs empty" title="Empty gear slot">·</span>'); }
    return `<div class="gear">${out.join('')}</div>`;
  }
  const upsHTML = o => o.ups.length || (o.offer && o.offer.length) ? `<div class="ups">${o.ups.map(id => `<span class="up ${C.UPGRADES[id].gen ? 'gen' : ''}" title="${esc(C.UPGRADES[id].text)}">${esc(C.UPGRADES[id].name)}</span>`).join('')}${o.offer && o.offer.length ? '<span class="up new">⬆ pick a skill</span>' : ''}</div>` : '';
  // earned share against the number they'd quit at
  const unpaidHTML = o => { const n = o.unpaid || 0, p = OT.patience(o); return `<small class="unpaid ${n >= p - 1 ? 'hot' : ''}" title="Jobs and towns in a row without pay (a share under $${OT.PAID_MIN}, the bench, riding past a town's jobs). At ${p} ${o.name.split(' ')[0]} wants out.">unpaid: ${n} of ${p}</small>`; };
  const shareHTML = o => unpaidHTML(o) + (o.trait === 'loyal' ? `<div class="share"><small>Share ${money(o.earned || 0)} · loyal: never quits</small></div>` : `<div class="share" title="${esc(o.name.split(' ')[0])} earns 10% of every job ${OT.pr(o, 'he', 'she')} rides on: ${Math.round(OT.WAGE * 100)}% of it is paid as wages at the fence, the rest (${money(o.stake != null ? o.stake : o.earned || 0)} so far) ${OT.pr(o, 'he', 'she')} takes if ${OT.pr(o, 'he', 'she')} quits. ${OT.pr(o, 'He', 'She')} thinks about quitting at ${money(o.retire)} earned."><small>Share ${money(o.earned || 0)} of ${money(o.retire)}</small><div class="bar"><i style="width:${Math.min(100, 100 * (o.earned || 0) / Math.max(1, o.retire))}%"></i></div></div>`);
  function crewHTML(sel, onlyOk, edit) {
    return `<div class="crew">${S.st.crew.filter(o => !onlyOk || o.status === 'ok').map(o => {
      const R0 = C.ROLES[o.role], T0 = C.TRAITS[o.trait];
      return `<div class="oc ${o.status !== 'ok' ? 'gone' : ''} ${T0.good ? '' : 'bad'} ${sel && sel.has(o.id) ? 'sel' : ''}" data-o="${o.id}">${pf(o)}<div><div class="nm">${esc(fullName(o))}</div>
        <div class="tr">${R0.icon} ${R0.name} · level ${o.level} · <b title="${esc(T0.text)}">${T0.name}</b> ${o.status === 'ok' ? pips(o.hp, o.maxHp) : `<span class="tag red">${o.status}</span>`}</div>
        ${o.status === 'ok' ? upsHTML(o) + gearHTML(o, edit) + shareHTML(o) : ''}</div></div>`;
    }).join('')}</div>`;
  }
  const itemsHTML = edit => { const L = S.st.stash, a = alive(); return `<div class="items">${L.length ? L.map((g, i) => `<span title="${esc(C.GEAR[g.k].text)}">${C.GEAR[g.k].icon} ${esc(C.GEAR[g.k].name)}${g.n != null ? ' ×' + g.n : ''}${edit ? ` <select data-equip="${i}" aria-label="Give the ${esc(C.GEAR[g.k].name)} to"><option value="">give to…</option>${a.filter(o => o.gear.length < OT.slots(o)).map(o => `<option value="${o.id}">${esc(short(o))}</option>`).join('')}</select>` : ''}</span>`).join('') : '<span class="muted">The stash is empty. Gear rides with each outlaw.</span>'}</div>`; };
  function saysHTML(text) { const m = S.st.marshal; return `<div class="says"><div class="pf">${Art.portrait(m.look, { star: true, label: m.name, bg: '#d9c3a0', bg2: '#8a6a4a' })}</div><div><b>${esc(m.name)}</b><br>${esc(text || m.says)}</div></div>`; }

  // travel
  function travelHTML() {
    const st = S.st, h = OT.here(st), nn = OT.nextNodes(st);
    const canTown = C.NODES[h.type].jobs && h.done;
    return `<div class="panel"><div class="cols"><div class="paper mapbox"><div class="row" style="padding:4px 8px"><h2 style="font-size:24px;color:var(--leather)">The territory</h2><span class="grow"></span><small>You're at <b>${esc(h.name)}</b>. Pick where to ride next (${nn.length} trail${nn.length > 1 ? 's' : ''}).</small></div>
      <div id="map">${Rn.mapSVG(st)}</div>
      <div class="row" style="padding:4px 8px"><small>🏘️🚉⚓ places with jobs · 🏜️💧🐄🌊👻🛤️ wild country (events) · the red wash is ${esc(st.marshal.name)}'s front. If it reaches you, ${OT.pr(st.marshal, 'his', 'her')} posse attacks. Hover or long-press a place for its card.</small><div id="frontLine" class="frontLine"></div>${canTown ? '<span class="grow"></span><button class="btn small" id="townBtn">Visit the town again</button>' : ''}</div></div>
      <div class="paper sheet"><h2>The gang</h2>${crewHTML()}<h3 style="font-family:var(--body);font-weight:700;margin:10px 0 4px">The stash</h3>${itemsHTML()}<div style="margin-top:10px">${saysHTML()}</div></div></div>
      ${st.log.length ? `<div class="paper sheet"><small>${st.log.slice(-4).map(l => esc(l.t)).join(' · ')}</small></div>` : ''}</div>`;
  }
  function bindTravel() {
    const st = S.st;
    document.querySelectorAll('.mapsvg .node.next').forEach(g => {
      const go = () => travelTo(+g.dataset.node);
      g.addEventListener('click', go); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    const tb = $('#townBtn'); if (tb) tb.onclick = () => act({ t: 'town' });
  }
  function travelTo(id) {
    if (S.travelling) return; S.travelling = true;
    const tok = document.querySelector('.mapsvg .gangToken'), [x, y] = Rn.mapPos(S.st, id);
    Snd.hooves(8);
    if (tok) tok.setAttribute('transform', `translate(${x},${y})`);
    setTimeout(() => { S.travelling = false; act({ t: 'go', node: id }); }, window.__otFast ? 0 : 950);
  }

  // plan
  let planSel = { looker: null, target: null, crew: new Set() };
  function catchHTML(t, crewIds) {
    if (!t.reqKnown) return `<div class="catch unk"><b>Catch: ?</b> <small>Not found yet. A first look finds it half the time; a second look (or a Scout) always does.</small></div>`;
    if (!t.req) return `<div class="catch ok"><b>✓ No catch</b> <small>Nothing nasty found here.</small></div>`;
    const Q = C.REQS[t.req], by = OT.beats(S.st, t.req, crewIds), all = OT.beats(S.st, t.req, alive().map(o => o.id));
    return `<div class="catch ${by ? 'ok' : 'bad'}"><b>${Q.icon} ${esc(Q.name)}</b><small>${esc(Q.text)}</small><small><b>Needs:</b> ${esc(Q.beat)}.</small>
      <small>${by ? `✓ ${esc(short(by))} in this crew can deal with it.` : all ? `✗ Not in this crew: ${esc(short(all))} could do it.` : `✗ Nobody in the gang can. ${esc(Q.worse)}`}</small></div>`;
  }
  function planHTML() {
    const st = S.st, P = st.plan, h = OT.here(st);
    const crew = alive(), looked = P.looked || [], capHit = looked.length >= OT.SCOUT_CAP;
    if (!planSel.looker || !crew.some(o => o.id === planSel.looker)) planSel.looker = crew.slice().sort((a, b) => OT.spotChance(st, a) - OT.spotChance(st, b))[0].id;
    const tp = planSel.target != null ? P.targets[planSel.target] : null, cmax = tp ? tp.crewMax : OT.CREW_MAX;
    if ([...planSel.crew].some(id => !crew.some(o => o.id === id))) planSel.crew = new Set();
    if (!planSel.crew.size) planSel.crew = new Set(crew.slice(0, Math.min(cmax, crew.length)).map(o => o.id));
    while (planSel.crew.size > cmax) planSel.crew.delete([...planSel.crew].pop());
    const looker = crew.find(o => o.id === planSel.looker), ids = [...planSel.crew], tags = Hp.compareTags(gv());
    const cards = P.targets.map(t => {
      const J = C.JOBS[t.type], e = t.est, Z = C.SIZES[t.size];
      const loot = !e ? '<b>?</b>' : e.loot[0] === e.loot[1] ? `<b>${money(e.loot[0])}</b>` : `${money(e.loot[0])}–${money(e.loot[1])}`;
      const law = !e ? '<b>?</b>' : e.law[0] === e.law[1] ? `<b>${e.law[0]} men</b>` : `${e.law[0]}–${e.law[1]} men`;
      const kinds = e && e.kinds ? (e.kinds.length ? kindList(e.kinds) : 'nobody but the local guards') : '';
      const exact = e && e.kinds ? `<div><span>Inside / riding in</span><span>${t.posted.length} / ${t.waves.length}</span></div>` : '';
      const local = C.MAPS[t.map].npcs.filter(n => n.k === 'guard').length;
      const blocked = capHit && !looked.includes(t.i), enough = crew.length >= t.crewMin;
      return `<div class="paper tgt ${planSel.target === t.i ? 'pick' : ''} ${blocked ? 'nolook' : ''}" data-t="${t.i}">
        <div class="row"><span class="ic">${J.icon}</span><div><h3>${esc(J.name)}</h3><small>${esc(t.town)} · ${esc(C.MAPS[t.map].name)}</small></div></div>
        <div class="row"><span class="tag size ${t.size}">${esc(Z.name)}</span><span class="tag ${enough ? '' : 'red'}">${t.crewMin}–${t.crewMax} riders${enough ? '' : ` (you have ${crew.length})`}</span></div>
        <small>${esc(J.blurb)}</small>
        ${tags[t.i].length ? `<div class="cmpTags">${tags[t.i].map(x => `<span class="tag ${x.good ? 'green' : 'dim'}">${esc(x.text)}</span>`).join('')}</div>` : ''}
        <div class="lines"><div><span>Money</span><span>${loot}</span></div><div><span>The Marshal's men</span><span>${law}</span></div>${exact}<div><span>Local guards</span><span>${local}</span></div>${kinds ? `<div><span>Who</span><span>${esc(kinds)}</span></div>` : ''}</div>
        ${catchHTML(t, planSel.target === t.i ? ids : crew.map(o => o.id))}
        <div class="row">${t.looks ? `<span class="tag">${t.looks} look${t.looks > 1 ? 's' : ''}</span>` : '<span class="tag">not scouted</span>'}${t.exact ? '<span class="tag green">exact</span>' : ''}${t.trail ? '<span class="tag green">back trail</span>' : ''}${t.spotted ? '<span class="tag red">scout spotted</span>' : ''}</div>
        <div class="row">${P.looks > 0 ? (blocked ? `<button class="btn small off" data-look="${t.i}" aria-disabled="true">🚫 Can't scout: you picked your two</button>` : `<button class="btn small" data-look="${t.i}">${t.looks ? 'Look deeper' : 'Send'} ${esc(short(looker))} <small>(${Math.round(OT.spotChance(st, looker) * 100)}% spotted)</small></button>`) : ''}<button class="btn small ${planSel.target === t.i ? 'go' : ''} ${enough ? '' : 'off'}" data-pick="${t.i}" ${enough ? '' : 'aria-disabled="true"'}>${planSel.target === t.i ? 'This job ✓' : 'Pick this job'}</button></div>
      </div>`;
    }).join('');
    const chips = (sel, attr) => crew.map(o => `<button class="chip" data-${attr}="${o.id}" aria-pressed="${sel(o)}">${pf(o)}<span>${esc(short(o))}<br><small>${C.ROLES[o.role].icon} ${C.ROLES[o.role].name} ${pips(o.hp, o.maxHp)}${o.gear.length ? ' ' + o.gear.map(g => C.GEAR[g.k].icon).join('') : ''}</small></span></button>`).join('');
    const warn = tp && tp.reqKnown && tp.req && !OT.beats(st, tp.req, ids) ? `<p class="warn">⚠ Nobody in this crew can deal with the ${esc(C.REQS[tp.req].name.toLowerCase())}. ${esc(C.REQS[tp.req].worse)}</p>` : tp && !tp.reqKnown ? '<p class="warn mild">This job hasn\'t been checked for a catch. Going in blind is a gamble.</p>' : '';
    const nOk = tp ? ids.length >= tp.crewMin && ids.length <= tp.crewMax : false;
    return `<div class="panel">
      <div class="paper sheet"><div class="row"><h2>Three jobs at ${esc(h.name)}</h2><span class="grow"></span><span class="tag">${P.looks} look${P.looks === 1 ? '' : 's'} left</span><span class="tag ${capHit ? 'red' : ''}">scouted ${looked.length} of ${OT.SCOUT_CAP} targets</span></div>${saysHTML()}
        <p style="margin:8px 0 4px">${st.vs ? 'The Marshal (a person) places his men across these three before you scout, and seals his orders: you can\'t see where.' : 'The Marshal\'s men are already spread across these three, but you can\'t see where.'} <b>You can only scout two of the three.</b> A first look gives a rough idea; a second look (or any look by a Scout) gives exact numbers and always finds the catch; more looks mark a back trail out. Each look can get your outlaw spotted, and then more men get wired there.</p>
        <div class="row"><small>Who looks:</small><div class="chips">${chips(o => o.id === planSel.looker, 'looker')}</div></div>
        ${P.notes.length ? `<ul class="notes">${P.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</div>
      <div class="targets">${cards}</div>
      <div class="paper sheet"><div class="row"><h3 style="font-family:var(--body);font-weight:700">Who rides in ${tp ? `(${tp.crewMin} to ${tp.crewMax}; ${ids.length} picked)` : '(pick a job first)'}</h3><div class="chips">${chips(o => planSel.crew.has(o.id), 'crew')}</div></div>
        ${crew.length > ids.length ? `<small>The rest wait at the hideout and rest up.</small>` : ''}${warn}
        <div class="row" style="margin-top:10px"><button class="btn" id="skipBtn">Ride on without robbing</button><span class="grow"></span><button class="btn go ${!nOk ? 'off' : ''}" id="robBtn" ${!nOk ? 'aria-disabled="true"' : ''}>Ride in: ${!tp ? 'pick a job' : !nOk ? `pick ${tp.crewMin}–${tp.crewMax} riders` : esc(C.JOBS[tp.type].name)}</button></div></div>
    </div>`;
  }
  // a sensible first crew for a job: whoever deals with a known catch, then the healthiest, up to the job's most
  function pickCrew(t) { const a = alive().slice().sort((x, y) => y.hp / y.maxHp - x.hp / x.maxHp), by = t.reqKnown && t.req ? OT.beats(S.st, t.req, a.map(o => o.id)) : null; return (by ? [by] : []).concat(a.filter(o => o !== by)).slice(0, t.crewMax).map(o => o.id); }
  const kindList = ks => { const c = {}; for (const k of ks) c[k] = (c[k] || 0) + 1; return Object.entries(c).map(([k, n]) => { const w = C.NPCS[k].name.toLowerCase(); return `${n} ${n === 1 ? w : /y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's'}`; }).join(', '); };
  function bindPlan() {
    document.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { const c = Hp.lookChecklist(gv(), +b.dataset.look, planSel.looker); if (!c.ok) return showChecklist('Can\'t scout this one', c, b); const h0 = S.st.heat; const r = act({ t: 'look', target: +b.dataset.look, by: planSel.looker }); if (r) { const f = S.st.fx.find(f => f.k === 'look'); if (f && f.spotted) { Snd.shout(); flowToast(`Spotted! Heat ${h0} → ${S.st.heat}, and the Marshal wires a man there.`, 'out'); } else Snd.click(); } });
    document.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') { const t0 = S.st.plan.targets[+b.dataset.pick]; return showChecklist(`The ${C.JOBS[t0.type].name.toLowerCase()}`, Hp.robChecklist(gv(), t0.i, alive().map(o => o.id).slice(0, t0.crewMax)), b); } planSel.target = +b.dataset.pick; const t = S.st.plan.targets[planSel.target]; planSel.crew = new Set(pickCrew(t)); Snd.click(); show(); });
    document.querySelectorAll('[data-looker]').forEach(b => b.onclick = () => { planSel.looker = b.dataset.looker; Snd.click(); show(); });
    document.querySelectorAll('[data-crew]').forEach(b => b.onclick = () => { const id = b.dataset.crew, t = planSel.target != null ? S.st.plan.targets[planSel.target] : null, mx = t ? t.crewMax : OT.CREW_MAX; if (planSel.crew.has(id)) planSel.crew.delete(id); else if (planSel.crew.size < mx) planSel.crew.add(id); else toast(`${mx} at most for this job.`); Snd.click(); show(); });
    $('#skipBtn').onclick = () => { planSel = { looker: null, target: null, crew: new Set() }; act({ t: 'skip' }); };
    $('#robBtn').onclick = () => { const c = Hp.robChecklist(gv(), planSel.target, [...planSel.crew]); if (!c.ok) return showChecklist('Before you ride in', c, $('#robBtn')); const a = { t: 'rob', target: planSel.target, crew: [...planSel.crew] }; planSel = { looker: null, target: null, crew: new Set() }; Snd.whistle(); act(a); };
  }

  // hideout
  function newsHTML(n) {
    const st = S.st, r = n.rec;
    const faces = alive().slice(0, 4);
    return `<div class="row" style="align-items:flex-start;gap:18px"><div class="news grow"><div class="mast"><span>Vol. ${st.jobsDone}</span><b>THE TERRITORY GAZETTE</b><span>Price 5¢</span></div>
      <h2>${esc(n.headline)}</h2>
      <p>${r.take > 0 ? `Robbers made off with ${money(r.take)}` : 'The robbers got nothing'} at the ${esc(r.town)} ${esc((C.JOBS[r.type] || { name: 'job' }).name.toLowerCase())}.${r.alarm ? ' The alarm was raised.' : ' Nobody noticed until they were gone.'}${r.kills.guard + r.kills.law + r.kills.civ ? ` ${r.kills.guard + r.kills.law + r.kills.civ} dead.` : ''}${r.dyn ? ' Witnesses report an explosion.' : ''}${r.jailed.length ? ` ${r.jailed.length} of the gang ${r.jailed.length > 1 ? 'are' : 'is'} in jail.` : ''}</p>
      ${n.lines.map(l => `<p>${esc(l)}</p>`).join('')}
      <div class="hires"><b>THE MARSHAL'S NEW HIRES:</b> ${n.hires.length ? esc(n.hires.join(', ')) : 'none this week'}.</div>
      <p class="muted" style="font-size:13px">Notoriety +${r.dNotor} · heat +${r.dHeat}</p></div>
      <div class="poster"><div class="w">WANTED</div><div class="faces">${faces.map(o => `<div>${Art.portrait(o.look, { label: o.name, mask: true, bg: '#e3cc9c', bg2: '#b8935a' })}</div>`).join('')}</div><div>${esc(st.gangName)}</div><div class="r">${money(n.reward)}</div><small style="font-family:var(--body)">dead or alive</small></div></div>`;
  }
  // FTL-style choice: one rider at a time picks one of up to three skills
  function upgradeHTML() {
    const o = alive().find(x => x.offer && x.offer.length); if (!o) return '';
    const more = alive().filter(x => x.offer && x.offer.length).length - 1;
    return `<div class="paper sheet levelup"><div class="row"><div class="lvpf">${pf(o, { mood: 'grin' })}</div><div class="grow"><h2>${esc(fullName(o))} reached level ${o.level}</h2><small>${C.ROLES[o.role].icon} ${C.ROLES[o.role].name}. Pick one skill to learn${o.picks > 1 ? ` (${o.picks} picks waiting)` : ''}${more > 0 ? `; ${more} more rider${more > 1 ? 's' : ''} after this` : ''}.</small></div></div>
      <div class="upchoices">${o.offer.map(id => { const U = C.UPGRADES[id]; return `<button class="upc ${U.gen ? 'gen' : ''}" data-up="${id}" data-who="${o.id}"><span class="kind">${U.gen ? 'General skill' : `${C.ROLES[U.role].icon} ${C.ROLES[U.role].name}${U.adv ? ' · advanced' : ''}`}</span><b>${esc(U.name)}</b><span>${esc(U.text)}</span></button>`; }).join('')}</div></div>`;
  }
  function bindUpgrade() { document.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { if (act({ t: 'upgrade', who: b.dataset.who, id: b.dataset.up })) { Snd.whistle(); toast(`Learned: ${C.UPGRADES[b.dataset.up].name}.`); } }); }
  function bindGear() {
    document.querySelectorAll('[data-unequip]').forEach(b => b.onclick = () => { Snd.click(); act({ t: 'unequip', who: b.dataset.unequip, i: +b.dataset.i }); });
    document.querySelectorAll('[data-equip]').forEach(b => b.onchange = () => { if (b.value) { Snd.click(); act({ t: 'equip', who: b.value, i: +b.dataset.equip }); } });
  }
  function hideoutHTML() {
    const st = S.st, H = st.hideout, h = OT.here(st);
    return `<div class="panel">${upgradeHTML()}${st.news ? newsHTML(st.news) : ''}
      <div class="cols"><div class="paper sheet"><h2>The hideout</h2><p>An old line shack in the hills above ${esc(h.name)}. ${has('doc') ? 'Doc stitches everyone up.' : 'Everyone mends a little.'} ${H.days ? `You've lain low ${H.days} day${H.days > 1 ? 's' : ''}.` : ''}</p>
        ${crewHTML(null, true, true)}${retainHTML()}<h3 style="font-family:var(--body);font-weight:700;margin:10px 0 4px">The stash</h3>${itemsHTML(true)}
        <div class="row" style="margin-top:12px"><button class="btn sage" id="lowBtn">Lie low a day <small style="color:#e8f4d8">(heat −12, +1 wound each, practise a card; the front gains ground)</small></button><span class="grow"></span><button class="btn go" id="leaveBtn">Ride into town to fence it</button></div></div>
        <div class="paper sheet"><h2>The take</h2><p style="font-size:22px;margin:0">${money(st.pendingLoot || 0)}</p><small>The fence keeps ${alive().some(o => OT.hasUp(o, 'tk_fence')) ? '18' : has('talker') ? '27' : '30'}%${alive().some(o => o.trait === 'greedy') ? ', and greedy hands take $100 each' : ''}.</small><div style="margin-top:10px">${saysHTML(frontLine())}</div></div></div>${campfireHTML()}</div>`;
  }
  // riders who haven't been paid lately: a retainer keeps them sweet (one each per stay at the hideout)
  function retainHTML() {
    const st = S.st, owed = alive().filter(o => (o.unpaid || 0) > 0); if (!owed.length) return '';
    const done = st.hideout.retained || [];
    return `<div class="retain"><b>Unpaid riders.</b> <small>A retainer of ${money(OT.RETAINER)} takes one off their count.</small><div class="row" style="margin-top:4px">${owed.map(o => `<button class="btn small ${done.includes(o.id) || st.cash < OT.RETAINER ? 'off' : ''}" data-retain="${o.id}" ${done.includes(o.id) || st.cash < OT.RETAINER ? 'aria-disabled="true"' : ''}>${esc(o.name.split(' ')[0])}: unpaid ${o.unpaid} of ${OT.patience(o)} · pay ${money(OT.RETAINER)}</button>`).join('')}</div></div>`;
  }
  const has = r => alive().some(o => o.role === r);
  function frontLine() { const st = S.st, gap = OT.here(st).col - st.front; return gap < 1 ? `${st.marshal.name} is less than a day behind you. Don't stay long.` : gap < 2.5 ? `${st.marshal.name}'s posse is a couple of days back.` : `${st.marshal.name} is still a long way off.`; }
  function bindHideout() { bindUpgrade(); bindGear(); bindCampfire(); $('#lowBtn').onclick = () => { Snd.click(); const h0 = S.st.heat, g0 = OT.here(S.st).col - S.st.front; if (act({ t: 'laylow' })) flowToast(`A day lying low: heat ${h0} → ${S.st.heat}, wounds mend; the front ${g0.toFixed(1)} → ${(OT.here(S.st).col - S.st.front).toFixed(1)} days behind.`, 'in'); }; $('#leaveBtn').onclick = () => { Snd.cash(); act({ t: 'leave' }); };
    document.querySelectorAll('[data-retain]').forEach(b => b.onclick = () => { const o = S.st.crew.find(x => x.id === b.dataset.retain), c = Hp.retainChecklist(gv(), b.dataset.retain); if (!c.ok) return showChecklist(`A retainer for ${o.name.split(' ')[0]}`, c, b); Snd.cash(); if (act({ t: 'retain', who: o.id })) flowToast(`−${hm(OT.RETAINER)} retainer to ${o.name.split(' ')[0]}: unpaid ${o.unpaid} of ${OT.patience(o)}.`, 'out'); }); }

  // town
  function townHTML() {
    const st = S.st, T = st.town;
    const crew = alive();
    const recs = T.recruits.map((o, i) => { const T0 = C.TRAITS[o.trait]; return `<div class="item"><div class="oc ${T0.good ? '' : 'bad'}">${pf(o)}<div><div class="nm">${esc(fullName(o))}</div><div class="tr">${C.ROLES[o.role].icon} ${C.ROLES[o.role].name} · level ${o.level} · <b>${T0.name}</b>: ${esc(T0.text)}</div></div></div><small>${esc(C.ROLES[o.role].power)}</small><button class="btn small ${st.cash < o.cost || crew.length >= OT.ROSTER_MAX ? 'off' : ''}" data-hire="${i}" ${st.cash < o.cost || crew.length >= OT.ROSTER_MAX ? 'aria-disabled="true"' : ''}>Hire for ${money(o.cost)}</button></div>`; }).join('');
    return `<div class="panel"><div class="paper sheet"><div class="row"><h2>${esc(T.name)}</h2><span class="grow"></span><b style="font-size:22px">${money(st.cash)}</b></div>
      ${T.gross ? `<p>The fence counts ${money(T.gross)} and hands over <b>${money(T.fenced)}</b> (he keeps ${Math.round(T.cut * 100)}%${T.greedy ? `; greedy hands take ${money(T.greedy)}` : ''}).${T.wages ? ` You pay the gang their wages: <b>${money(T.wages)}</b>.` : ''}</p>` : '<p>Nothing to fence. A drink, some trading, and back on the trail.</p>'}<p class="muted" style="margin:0">Money is for the gang now: wages, keeping riders who want out, and hiring. Gear comes from the trading counter, for cards.</p></div>
      ${upgradeHTML()}
      <div class="paper sheet"><h2>Drifters looking for work</h2><p class="muted" style="margin:0 0 8px">Your gang can grow to ${OT.ROSTER_MAX}; each job takes as many as its size allows, and the rest wait at the hideout. You have ${crew.length}.</p><div class="shop">${recs || '<small>Nobody wants to ride with you right now.</small>'}</div></div>
      ${counterHTML()}
      <div class="cols"><div class="paper sheet"><h2>The gang</h2>${crewHTML(null, true, true)}</div><div class="paper sheet"><h2>The stash</h2>${itemsHTML(true)}<div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn go" id="trailBtn">Back on the trail</button></div></div></div></div>`;
  }
  function bindTown() {
    bindUpgrade(); bindGear(); bindCounter();
    document.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const i = +b.dataset.hire, o = S.st.town.recruits[i], c = Hp.hireChecklist(gv(), i); if (!c.ok) return showChecklist(`Hire ${o.name.split(' ')[0]}`, c, b); if (act({ t: 'recruit', i })) { Snd.whistle(); flowToast(`−${hm(o.cost)}: ${o.name} joins as ${C.ROLES[o.role].name}.`, 'out'); } });
    $('#trailBtn').onclick = () => { Snd.click(); act({ t: 'leave' }); };
  }

  // event card
  function eventCard() {
    const st = S.st, box = $('#ev');
    if (!st.event) { box.classList.add('hidden'); return; }
    const ev = OT.eventDef(st), E0 = st.event;
    box.classList.remove('hidden');
    if (E0.result) {
      box.innerHTML = `<div class="card paper" role="dialog" aria-modal="true"><h2>${esc(ev.title)}</h2><p><i>${esc(E0.result.label)}</i></p><p style="font-size:19px">${esc(E0.result.text)}</p>${E0.result.said.map(s => `<p><b>${esc(s)}</b></p>`).join('')}<div class="row"><span class="grow"></span><button class="btn go" id="evOk">Go on</button></div></div>`;
      $('#evOk').onclick = () => act({ t: 'choose', i: 0 }); setTimeout(() => $('#evOk') && $('#evOk').focus(), 30); return;
    }
    const qo = ev.who ? st.crew.find(o => o.id === ev.who) : null;
    box.innerHTML = `<div class="card paper" role="dialog" aria-modal="true">${qo ? `<div class="row"><div style="width:84px">${pf(qo, { mood: 'calm' })}</div><h2 class="grow">${esc(ev.title)}</h2></div>${shareHTML(qo)}` : `<h2>${esc(ev.title)}</h2>`}<p style="font-size:18px">${esc(ev.text)}</p><div class="chs">${ev.choices.map((ch, i) => {
      const ok = OT.canChoose(st, ch), p = OT.choiceChance(st, ch);
      const need = ch.need ? (ch.need.startsWith('cash:') ? money(+ch.need.slice(5)) : ch.need.startsWith('item:') ? C.GEAR[ch.need.slice(5)].name : C.ROLES[ch.need].icon + ' ' + C.ROLES[ch.need].name) : '';
      return `<button class="btn ch" data-ch="${i}" ${ok ? '' : 'disabled'}>${need ? `<span class="tag">${esc(need)}</span>` : ''}${esc(ch.label)}<small>${ch.chance != null ? Math.round(p * 100) + '%' : ''}</small></button>`;
    }).join('')}</div></div>`;
    box.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { Snd.click(); act({ t: 'choose', i: +b.dataset.ch }); });
  }

  // notebook and menu
  function notebook() {
    const st = S.st, m = st.marshal, f = m.force;
    const habits = Object.entries(m.habits).sort((a, b) => b[1] - a[1]);
    overlay(`<div class="row"><div style="width:90px">${Art.portrait(m.look, { star: true, label: m.name, bg: '#d9c3a0', bg2: '#8a6a4a' })}</div><div><h2>${esc(m.name)}'s notebook</h2><small>What ${OT.pr(m, 'he knows, and what he has', 'she knows, and what she has')}</small></div></div>
      <p><b>His men:</b> ${kindList(Object.entries(f).flatMap(([k, n]) => Array(n).fill(k))) || 'none'} (${OT.poolSize(st)} in all: 3, +1 per 8 notoriety, +1 per 20 heat).</p>
      ${m.hunter ? `<p><b>On your trail:</b> ${esc(m.hunter.name)} ${m.hunter.alive ? '(rides with every posse)' : '(dead)'}.</p>` : ''}
      <p><b>Your habits:</b> ${habits.length ? habits.map(([k, n]) => `${C.JOBS[k].name} ×${n}`).join(', ') : 'none yet'}. ${OT.pr(m, 'He', 'She')} guards what you like to rob.</p>
      <p><b>Notoriety ${st.notor}</b>, reward ${money(OT.reward(st))}. Loud jobs and killing guards bring Pinkertons; killing lawmen brings bounty hunters; killing townsfolk brings the cavalry. Clean jobs barely make the papers.</p>
      <p><b>Goodwill ${st.goodwill}</b>: townsfolk who won't inform. Every 2 takes a man off each target.</p>
      <p><b>Heat ${st.heat}</b>: ${OT.pr(m, 'his', 'her')} front moves ${OT.frontStep(st).toFixed(2)} columns a day. Lying low cools it.</p>
      <div class="row"><span class="grow"></span><button class="btn" data-close>Close</button></div>`);
  }
  function menu() {
    if (VSU()) return VSU().menu();
    const inScene = !!(S.st && S.st.scene);
    const o = overlay(`<h2>Menu</h2><div class="row" style="flex-direction:column;align-items:stretch">
      <button class="btn" id="mS">${Snd.on ? 'Sound: on' : 'Sound: off'}</button>
      ${inScene ? `<button class="btn" id="mA">Auto-pause on alarms and wounds: ${S.autoPause ? 'on' : 'off'}</button>` : ''}
      <button class="btn" id="mH">How to play</button>
      ${solo() ? `<button class="btn" id="mTour">▶ Guided tour <small>${Hp.TOUR.length} short steps on the real screens</small></button><button class="btn" id="mCoach">💡 Advice line: ${coachOn() ? 'on' : 'off'} <small>a hint about what to do next</small></button>` : ''}
      <button class="btn" id="mQ">Save and quit to the title</button>
      <button class="btn" id="mE">Give up this run</button>
      <button class="btn" data-close>Back</button></div>`);
    o.querySelector('#mS').onclick = () => { Snd.toggle(); o.remove(); menu(); };
    const mA = o.querySelector('#mA'); if (mA) mA.onclick = () => { S.autoPause = !S.autoPause; store.set('ot:autoPause', S.autoPause); o.remove(); menu(); };
    o.querySelector('#mH').onclick = () => { o.remove(); help(); };
    const mT = o.querySelector('#mTour'); if (mT) mT.onclick = () => { o.remove(); startTour(); };
    const mC = o.querySelector('#mCoach'); if (mC) mC.onclick = () => { store.set('ot:coach', !coachOn()); o.remove(); renderCoach(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    o.querySelector('#mQ').onclick = () => { o.remove(); save(); Saves.flush(); S.st = null; title(); };
    o.querySelector('#mE').onclick = () => { o.remove(); const c = overlay(`<h2>Give up?</h2><p>The run is thrown away.</p><div class="row"><span class="grow"></span><button class="btn" data-close>No</button><button class="btn go" id="gy">Give up</button></div>`); c.querySelector('#gy').onclick = () => { c.remove(); Saves.clearLocal(); S.st = null; title(); }; };
  }
  function help() {
    const o = overlay(`<div class="help"><h2>How to play</h2>
      <button class="btn go" id="rTour" style="width:100%;margin:6px 0 10px">▶ Take the guided tour (${Hp.TOUR.length} steps on the real screens)</button>
      <p>Ride from Missouri to the Mexico border with ${money(OT.GOAL)} in your stash. Rob as you go. Every job makes the papers, and the papers bring the Marshal more men.</p>
      <h3>The loop</h3><p><b>Map</b> → <b>scout three jobs</b> → <b>the heist</b> → <b>the getaway</b> → <b>hideout</b> → <b>town</b> → map. The Marshal's front (the red wash) moves in every day. If it reaches you, the Marshal's posse attacks.</p>
      <h3>The game helps you</h3><p>Your first run starts with a <b>guided tour</b>: a short card on each screen as you reach it (the map, the plan, your first heist and getaway, the hideout and town). Skip it any time; replay it from ☰ or here. The <b>💡 line</b> under the top bar (and above the crew cards in a heist) says a good next move and why, with the numbers; tap it to see where, ✕ turns it off. <b>Hover</b> anything with the mouse, or <b>long-press</b> it on a touch screen, for its card: what it is, its numbers, and for lawmen and townsfolk what they will do next. When the game is paused, arrows show where every lawman is heading. A greyed-out button still answers a tap: it lists what is missing (✓ and ✗). Money that comes in or goes out pops up with the numbers, and when you reach a town a note says what the Marshal did since your last one.</p>
      <h3>Your gang</h3><p>You start with three riders and can hire up to ${OT.ROSTER_MAX}. Small jobs take 2–3 riders, medium 3–4, big 4–5; the rest rest up at the hideout. Riders level up from jobs and pick a <b>skill</b> each level. <b>Gear</b> (dynamite, lockpicks, a long rifle, a medical kit...) comes from the spoils and the trading counter and is carried by one rider: it lets anyone do a specialist's job, worse, and it's lost if they're killed or jailed. Each rider earns a <b>share</b> of every job; when it gets big enough they may want out with it.</p>
      <h3>Your cards: tricks, gear and a poker hand</h3><p>Your gang carries a <b>deck of trick cards</b> (you start with 8). Every card does something (a Smoke Bomb, a Distraction, a Bandage, Quick Draw...) and every card is also a <b>playing card</b>, with a rank (2 to ace) and a suit: ♠ spades are guns, ♣ clubs muscle, ♥ hearts grit and healing, ♦ diamonds money and talk.</p>
      <p><b>In a heist or getaway</b> you hold a few cards (bottom right). Playing one costs <b>nerve</b> (the orange dots; +1 every 12 s, +1 when the alarm rings). Tap a card (or press <kbd>F1</kbd>–<kbd>F5</kbd>), then click where it goes if it needs a spot or a person; or drag it onto the map. New cards come every 15 s, when the alarm rings and when someone goes down.</p>
      <p><b>Play it or hold it.</b> Instead of playing a card you can <b>hold</b> it (the 🃏 tab, or <kbd>Shift</kbd>+<kbd>F1</kbd>–<kbd>F5</kbd>) in your <b>poker hand</b>: up to 5 cards you keep from job to job (a held card leaves your deck). Build pairs, three of a kind, straights, flushes. Cash the hand in:</p>
      <ul><li><b>in the middle of a job</b> (a pair or better, the 💰 button or <kbd>Shift</kbd>+<kbd>C</kbd>) for a big effect at once: a full house heals the whole crew, a flush of spades makes everyone's guns blaze, four of a kind resets the alarm;</li>
      <li>or <b>at the trading counter in town</b> for trade credits: one card gets a basic credit (bandages), a pair a common one, and so on up to four of a kind (legendary gear) and a straight flush (a charm too). The 🂠 button shows exactly what each hand pays.</li></ul>
      <p><b>The spoils.</b> After every job that took money you pick 1 of 3 cards: a trick for your deck, a piece of gear for a rider, or any of them for your poker hand. Rare cards (gold) turn up more after big and clean jobs. Jokers are wild. Now and then a <b>charm</b> turns up: a lucky piece that helps all run (a Lucky Horseshoe, a Dead Man's Hand...).</p>
      <p><b>Keeping the deck good.</b> A smaller deck draws its best cards more often. At the hideout you can burn one card a stay, and practise (upgrade +) one card for every day you lie low; the trading counter also burns and marks cards.</p>
      <h3>Money is for people</h3><p>The store doesn't sell gear for money any more: gear, charms and services come from the trading counter, for cards. Money pays the gang: ${Math.round(OT.WAGE * 100)}% of each rider's share is paid as <b>wages</b> when you fence the loot, the rest they take if they quit; plus stipends and retainers for riders who go unpaid, and hiring new outlaws. And you need ${money(OT.GOAL)} of it at the border.</p>
      <h3>Scouting</h3><p>You can only scout two of the three jobs. Looking finds the money, the law, and the <b>catch</b>: a time-lock safe (needs dynamite), an iron express car, a strongbox only the clerk can open, a rifleman on the road, a long bleeding ride. Go in without what it needs and you get much less.</p>
      <h3>Heists and getaways run in real time</h3><p><kbd>Space</kbd> pauses (so does ⏸). While paused you can still give orders. <b>Click</b> an outlaw (or <kbd>1</kbd>–<kbd>5</kbd>) to select, drag a box for several. <b>Right-click</b> (or click, with someone selected) the floor to move, or a thing to use it: a safe to crack, loot to grab, a locked door to pick or force, a clerk to talk to or knock out, a lawman to shoot, the horses to ride out. The buttons along the bottom do the rest. Mouse wheel zooms; drag with the right mouse button or use <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to look around; <kbd>F</kbd> snaps back.</p>
      <h3>Staying unseen</h3><p>The coloured cones show what guards and townsfolk can see. Being seen in public is fine. Being seen behind the counter or in a back room (the red floor), carrying loot, or doing something wrong fills the <b>suspicion</b> meter. At 100 the alarm goes off. Forcing doors is loud; picking locks (Fast Hands) is silent. Guns and dynamite set off the alarm at once.</p>
      <h3>When it goes loud</h3><p>Everyone shoots on their own (<kbd>H</kbd> holds fire). Cover on the side facing the shooter cuts their chance. Waves of the Marshal's men ride in every few seconds. Downed outlaws can be helped up; shot again, they die; left behind, they're jailed.</p>
      <h3>The getaway</h3><p>The gang gallops right on its own. Click to steer a rider (the high trail, the rocks), <kbd>G</kbd> to halt and fight, <kbd>B</kbd> to drop a bag (it slows you; a lawman may stop for it; you can ride back for it).</p>
      <h3>Controls in a heist or getaway</h3><p>Every outlaw wears a number (1–5) over their head and on their crew card. Press the number to pick them, twice to follow them with the camera, <kbd>Shift</kbd>+number to add them, <kbd>\`</kbd> for everyone, <kbd>Tab</kbd> to go round the crew. <kbd>Shift</kbd>+<kbd>6</kbd>–<kbd>9</kbd> saves a group, <kbd>6</kbd>–<kbd>9</kbd> picks it again. <kbd>Shift</kbd>+right-click queues an order behind the one they're doing. Each card has that rider's best orders on it (crack, talk, help up, ride out) so you can order them without picking them first; long-press a card on a phone. <kbd>?</kbd> or the ⌨ button shows every key.</p>
      <h3>Hiding, doors and the banks</h3><p>The banks are buildings now: a lobby with pillars, teller cages, the manager's office, a back hall and storeroom, the vault behind a barred door, a back yard with the horses and an alley down the side. Closed doors block sight. A curtained nook or closet (marked <i>hide</i>) hides whoever is in it unless a guard walks right up. Guards walk routes from room to room: time it.</p>
      <h3>Riding out of town</h3><p>A getaway from a town starts on Main Street: past the storefronts and a freight wagon across half the street, over the rail crossing (a freight train is due, and it closes the street for a few seconds: get across first and it holds the posse back) and over the one bridge across the arroyo.</p>
      <h3>Paying the gang</h3><p>Riders who go unpaid get restless: a job that pays their share under $${OT.PAID_MIN}, a job they sat out, or a town you rode past without robbing it. After 3 in a row (Loyal 5, Greedy 2; their card shows "unpaid: 2 of 3") they want out: let them go, pay them a stipend, or have a Smooth Talker talk them round. At the hideout a ${money(OT.RETAINER)} retainer takes one off.</p>
      <h3>The collection</h3><p>Named gangs (the James-Younger Gang, Belle Starr, the Wild Bunch, the Daltons, Sam Bass, Black Bart, the Renos, Joaquín Murrieta) and named lawmen (Pinkerton, Bass Reeves, Wyatt Earp, Bill Tilghman, Heck Thomas, Judge Parker's deputies, Captain McNelly) are unlocked by what you pull off in your runs, like FTL's ships. Each has its own riders or perks and one quirk that changes how it plays. 📜 The collection on the title shows them all, and how to unlock the locked ones.</p>
      <h3>Play the Marshal</h3><p>Pick <b>Play the Marshal</b> on the title to hunt a bot gang yourself. You see only what the law sees: where they've been seen, the papers, and what your men can see in a heist or getaway. Every town they ride into you hire men, place them across the three jobs and seal your orders; then end your day and they ride on. In a heist you give your men orders as the job happens (Space pauses in solo; the numbers on your men pick them). How the gang rides (careful, greedy, wild or ghostly) is revealed at the end.</p>
      <h3>1-v-1 online: the gang against a Marshal</h3><p>Pick <b>1-v-1 online</b> on the title, create a room and send the code (or join with one). One of you rides the gang (the whole game above); the other <b>is the Marshal</b>. Playing Solo is the same as playing against a Marshal bot.</p>
      <p><b>The Marshal</b> doesn't see where the gang is, only where it's been <b>seen</b>: riding into a town, a robbery, a spotted scout, an ambush, an informer. Every town the gang rides into pays him money and deals him 3 cards. He <b>hires men</b> (deputies, Pinkertons, bounty hunters, cavalry, a sharpshooter) up to a pool that grows with the gang's notoriety and heat, and they stay until they're killed. At each town he <b>places his men</b> across the three jobs (inside as guards, or riding in after the alarm), may seal a card onto a job (an iron safe, the clerk keeps the key, a rifle on the road), and keeps the rest back to ride with the posse. Then he <b>seals his orders</b>: the gang's scouts look only after that. He also picks which trail his <b>front</b> pushes hardest along (north, middle or south: +${C.VS.push} there, −${C.VS.pushOff} on the others), sealed before every ride, and can play cards at once: wire ahead, reward posters, an informer, telegraph the posse.</p>
      <p><b>In a heist or getaway</b> the gang's screen runs the action; the Marshal watches what <b>his men can see</b> and gives orders: which door the next wave comes in by and what it goes for (the gang, their horses, the money), a guard to hold, move in or go and look somewhere, a roadblock or his sharpshooter ahead of the getaway, the posse to ride hard or split. He gets one order every ${C.VS.tokens.every} s (${C.VS.tokens.max} at most) and they arrive a moment later.</p>
      <p><b>Pausing is limited</b>: the gang has ${C.VS.pauseBudget} s of pause per job (heist and getaway together, menus count too), and every pause gives the Marshal a free order. To stop the whole match for real life, use the menu's Pause the match: both screens stop until someone resumes, and either player can leave for now and come back from Continue.</p>
      <p><b>Fair play.</b> The gang's run stays on its own device, so the Marshal's screen never has it. The Marshal's placements and his front stay on his device, sealed with a code; a scout opens only the job he looked at (the Marshal's screen can't tell which), and everything is opened and checked when the gang rides in. After each heist and getaway the Marshal's screen re-runs it from its start and every order and checks it came out the same, and he can watch the replay.</p>
      <div class="row"><span class="grow"></span><button class="btn" data-close>Close</button></div></div>`);
    o.querySelector('#rTour').onclick = () => { o.remove(); startTour(); };
  }

  // over
  function overHTML() {
    const st = S.st, r = st.result;
    const t = r.won ? 'Retired in Mexico' : r.why === 'broke' ? 'Broke at the border' : 'The gang is finished';
    const sub = r.won ? `You crossed with ${money(st.cash)}. Nobody ever caught ${esc(st.gangName)}.` : r.why === 'broke' ? `You made it across with ${money(st.cash)} of the ${money(st.goal)} you needed. A cantina job, and a lot of stories.` : `${esc(st.marshal.name)} got you all. Reward paid: ${money(OT.reward(st))}.`;
    const rows = st.jobs.map(j => `<tr><td>${esc(j.town)}</td><td>${esc((C.JOBS[j.type] || { name: j.type }).name)}</td><td>${money(j.take)}</td><td>${j.alarm ? 'alarm' : 'clean'}</td><td>${j.kills.guard + j.kills.law + j.kills.civ}</td><td><small>${esc(C.headline(j, st.gangName))}</small></td></tr>`).join('');
    return `<div class="panel"><div class="paper sheet"><h1 class="endTitle">${t}</h1><p style="text-align:center;font-size:19px">${sub}</p>
      <div class="row" style="justify-content:center"><span class="tag">${st.jobsDone} jobs</span><span class="tag">${money(st.stats.taken)} taken</span><span class="tag">${money(st.stats.fenced)} after the fence</span><span class="tag">notoriety ${st.notor}</span><span class="tag">${st.stats.ambushes} ambushes</span><span class="tag">seed ${st.seed}</span></div></div>
      <div class="cols"><div class="paper sheet"><h2>The jobs</h2><table class="jobs"><tr><th>Where</th><th>Job</th><th>Take</th><th></th><th>Dead</th><th>Headline</th></tr>${rows}</table></div>
      <div class="paper sheet"><h2>The gang</h2>${crewHTML()}${st.stats.dead.length ? `<p><b>Buried:</b> ${esc(st.stats.dead.join(', '))}</p>` : ''}${st.stats.jailed.length ? `<p><b>Jailed:</b> ${esc(st.stats.jailed.join(', '))}</p>` : ''}</div></div>
      <div class="row" style="justify-content:center"><button class="btn" id="replayBtn">Ride the same trail again (seed ${st.seed})</button><button class="btn go" id="newBtn">New run</button></div></div>`;
  }
  function bindOver() {
    const r = S.st.result; (r.won ? Snd.win : Snd.lose)();
    Saves.clearLocal();
    $('#replayBtn').onclick = () => startRun(S.st.gang === 'custom' || S.st.gang === 'char' ? 'quiet' : S.st.gang, S.st.seed, S.st.char);
    $('#newBtn').onclick = () => { S.st = null; title(); };
  }

  // =================== the cards (deck.js): faces, the poker hand, the deck viewer, the spoils ===================
  const Dk = window.OTDeck;
  const modeText = K => (K.mode === 'heist' ? 'Heist' : K.mode === 'chase' ? 'Getaway' : 'Heist or getaway') + (K.when === 'quiet' ? ', before the alarm' : '');
  function cardHTML(c, opt) {
    opt = opt || {};
    const trick = Dk.isTrick(c), K = trick && C.CARDS[c.k], rar = Dk.rarity(c), sz = opt.size || 'md';
    const tierName = trick ? C.RARITY[rar].name : c.k === 'joker' ? 'Wild' : C.TIER[C.GEAR_TIER[c.k]].name + ' gear';
    if (sz === 'mini') return `<div class="tcard mini pcm s-${c.s || 'j'} r-${rar} ${opt.cls || ''}" data-cid="${c.id}" ${opt.attrs || ''} title="${esc(Dk.corner(c) + ' ' + Dk.name(c) + ': ' + Dk.text(c))}"><b>${c.k === 'joker' ? '★' : Dk.RSHORT(c.r)}</b><span>${c.s ? C.SUITS[c.s].sym : 'J'}</span></div>`;
    const face = `<div class="tcard ${sz} r-${rar} ${c.up ? 'up' : ''} ${sz === 'lg' ? opt.cls || '' : opt.cls || ''}" data-cid="${c.id}" ${sz === 'lg' ? '' : opt.attrs || ''} title="${esc(Dk.corner(c) + ' ' + Dk.name(c) + ': ' + Dk.text(c))}">${Art.card(c)}
      ${trick ? `<span class="cost" aria-label="${Dk.cost(c)} nerve">${Dk.cost(c)}</span>` : `<span class="kindtag">${c.k === 'joker' ? 'WILD' : 'GEAR'}</span>`}
      <span class="nm">${esc(Dk.name(c))}</span>${opt.extra || ''}</div>`;
    // a large card: the face, and what it does written underneath
    return sz === 'lg' ? `<div class="cardBox" ${opt.attrs || ''}>${face}<div class="tx"><b>${esc(Dk.corner(c))} ${esc(Dk.name(c))}</b> ${esc(Dk.text(c))}</div><div class="meta">${esc(tierName)}${trick ? ' · ' + esc(modeText(K)) : ''}${trick ? ` · ${Dk.cost(c)} nerve` : ''}</div></div>` : face;
  }
  const credHTML = t => `<span class="credit t-${t}">${t === 'charm' ? '🧿 Charm' : esc(C.TIER[t].name)}</span>`;
  const payTown = ev => Dk.townPay(ev).map(credHTML).join(' ');
  // the poker hand: up to 5 held cards, the best hand named, and what it would pay here
  function pokerHTML(pocket, where, opt) {
    opt = opt || {};
    const ev = Dk.evaluate(pocket, S.st.charms), sel = opt.sel;
    const cards = pocket.map(c => cardHTML(c, { size: where === 'scene' || where === 'mini' ? 'mini' : 'md', cls: (sel && sel.has(c.id) ? 'picked' : '') + (ev && ev.used && ev.used.includes(c.id) ? ' inhand' : ''), attrs: opt.pick ? 'data-pk="' + c.id + '" role="button" tabindex="0"' : '' })).join('');
    const empty = Array.from({ length: Math.max(0, C.SHOP.pocket - pocket.length) }, () => `<div class="tcard ${where === 'scene' || where === 'mini' ? 'mini' : 'md'} slot" aria-hidden="true"></div>`).join('');
    const pay = !pocket.length ? '<small>Hold cards to build a poker hand.</small>' : where === 'scene' ? (ev.rank >= 1 ? `<small>Cash in now: <b>${esc(C.PAY_SCENE[ev.rank].name)}</b></small>` : '<small>A pair or better cashes in here.</small>') : `<small>At the counter: ${payTown(ev)}</small>`;
    return `<div class="poker ${where}"><div class="pkCards">${cards}${empty}</div><div class="pkInfo"><b>${pocket.length ? esc(ev.desc) : 'No cards held'}</b>${pay}</div></div>`;
  }
  function payTableHTML() {
    const ex = ['A single card', '8♠ 8♥', 'A♠ A♦ 8♣ 8♥', '7♣ 7♥ 7♦', '5 6 7 8 9 (any suits)', 'five cards of one suit', '3 of one rank + 2 of another', '4 of one rank', 'a straight in one suit', '10 J Q K A in one suit'];
    return `<table class="paytable"><tr><th>Hand</th><th>Looks like</th><th>At the counter</th><th>Cashed in a scene</th></tr>${C.HANDS.map((h, r) => `<tr><td><b>${h}</b></td><td>${ex[r]}</td><td>${C.PAY_TOWN[r].map(credHTML).join(' ')}</td><td>${r ? `<b>${esc(C.PAY_SCENE[r].name)}</b>: ${esc(C.PAY_SCENE[r].text)}` : '—'}</td></tr>`).join('')}</table>
      <p class="muted" style="font-size:14px">Jokers are wild. A credit buys one thing of its tier or lower at a trading counter; spend it a tier or more lower and you keep a credit of what you bought's tier (two pair: one uncommon, or two commons). Suits: ♠ guns, ♣ muscle, ♥ grit and healing, ♦ money and talk.${(S.st.charms || []).includes('deadhand') ? ' Your Dead Man\'s Hand: aces and eights two pair counts as a full house.' : ''}${(S.st.charms || []).includes('marked') ? ' Your Marked Deck: flushes and straights need only 4 cards.' : ''}</p>`;
  }
  const charmHTML = k => `<div class="charm r-${C.CHARMS[k].rarity}" title="${esc(C.CHARMS[k].text)}"><span class="ci">${Art.charmIcon(k)}</span><div><b>${esc(C.CHARMS[k].name)}</b><small>${esc(C.CHARMS[k].text)}</small></div></div>`;
  function deckViewer(tab) {
    const st = S.st; tab = tab || 'deck';
    const sc = st.scene, K = sc && sc.cards;
    const order = { signature: 0, rare: 1, uncommon: 2, common: 3 };
    const deck = st.deck.slice().sort((a, b) => order[Dk.rarity(a)] - order[Dk.rarity(b)] || Dk.name(a).localeCompare(Dk.name(b)));
    const pocket = K ? K.pocket : st.pocket;
    const body = tab === 'deck' ? `<p class="muted" style="margin:2px 0 8px">${st.deck.length} trick cards. In a heist or getaway you draw from the ones that work there and play them for <b>nerve</b>, or <b>hold</b> them for your poker hand (a held card leaves the deck).${K ? ` This scene: ${K.draw.length} to draw, ${K.disc.length} played or discarded.` : ''}</p><div class="cardGrid">${deck.map(c => cardHTML(c, { size: 'lg' })).join('')}</div>`
      : tab === 'hand' ? `${pokerHTML(pocket, sc ? 'scene' : 'run')}<div class="cardGrid" style="margin-top:10px">${pocket.map(c => cardHTML(c, { size: 'lg' })).join('')}</div>${(st.credits || []).length ? `<p><b>Trade credits:</b> ${st.credits.map(credHTML).join(' ')}</p>` : ''}`
      : tab === 'charms' ? ((st.charms || []).length ? `<div class="charms">${st.charms.map(charmHTML).join('')}</div>` : '<p class="muted">No charms yet. They turn up in the spoils of a good job now and then, and a straight flush or better at the trading counter buys one.</p>')
      : payTableHTML();
    const o = overlay(`<div class="row"><h2 style="margin:0">Your cards</h2><span class="grow"></span><button class="btn small" data-close>Close</button></div>
      <div class="colTabs">${[['deck', `🂠 Deck (${st.deck.length})`], ['hand', `🃏 Poker hand (${pocket.length}/5)`], ['charms', `🧿 Charms (${(st.charms || []).length})`], ['pay', '💰 What hands pay']].map(([k, l]) => `<button class="chip" data-tab="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>${body}`, 'wide');
    o.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { o.remove(); deckViewer(b.dataset.tab); });
    return o;
  }
  // pick a card from the deck (to burn or upgrade)
  function pickCard(title, filter, then) {
    const cards = S.st.deck.concat(filter.pocket ? S.st.pocket.filter(Dk.isTrick) : []).filter(filter.f || (() => true));
    const o = overlay(`<div class="row"><h2 style="margin:0">${esc(title)}</h2><span class="grow"></span><button class="btn small" data-close>Cancel</button></div><div class="cardGrid">${cards.map(c => cardHTML(c, { size: 'lg', attrs: `data-pick="${c.id}" role="button" tabindex="0"` })).join('') || '<p>No cards to pick.</p>'}</div>`, 'wide');
    o.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { o.remove(); then(b.dataset.pick); });
  }
  // the spoils after a job: pick 1 of 3 cards (trick into the deck, gear onto a rider, or anything into the poker hand)
  function spoilsCard() {
    const st = S.st, box = $('#spoils');
    if (!st.spoils || st.event || st.phase === 'heist' || st.phase === 'chase') { box.classList.add('hidden'); return; }
    const P = st.spoils, full = st.pocket.length >= C.SHOP.pocket, a = alive();
    const sub = P.why === 'ambush' ? 'You shook the posse off. Something to show for it:' : P.why === 'event' ? 'Pick one:' : `Every job pays twice: the money, and one of these. Take one, or skip it (a thinner deck draws its best cards more often).`;
    const cards = P.cards.map((c, i) => {
      const kind = Dk.kindOf(c), would = Dk.evaluate(st.pocket.concat([c]), st.charms);
      const hold = `<button class="btn small" data-sp="${i}" data-how="hold" ${full ? 'disabled title="Your poker hand is full"' : ''}>🃏 Hold for poker</button><small class="would">${full ? 'Poker hand full' : 'Would make: ' + esc(would.desc)}</small>`;
      const main = kind === 'trick' ? `<button class="btn small go" data-sp="${i}" data-how="deck">＋ Add to the deck</button>`
        : kind === 'gear' ? `<select data-spgear="${i}" aria-label="Who gets the ${esc(Dk.name(c))}"><option value="">Give the ${esc(Dk.name(c).toLowerCase())} to…</option>${a.map(o => `<option value="${o.id}" ${o.gear.length >= OT.slots(o) ? 'disabled' : ''}>${esc(short(o))}${o.gear.length >= OT.slots(o) ? ' (full)' : ''}</option>`).join('')}<option value="stash">the stash</option></select>` : '';
      return `<div class="spoil" style="--i:${i}">${cardHTML(c, { size: 'lg', cls: 'deal' })}<div class="spBtns">${main}${hold}</div></div>`;
    }).join('');
    box.innerHTML = `<div class="card paper spoilsCard" role="dialog" aria-modal="true" aria-label="The spoils"><div class="row"><h2 style="margin:0">${P.why === 'job' ? 'The spoils' : 'Spoils'}</h2><span class="grow"></span><button class="btn small" id="spDeck">🂠 Your cards</button></div><p style="margin:4px 0 10px">${sub}</p>
      ${P.cards.length ? `<div class="spoils">${cards}</div>` : ''}
      ${P.charm ? `<div class="charmOffer">${charmHTML(P.charm)}<button class="btn go" id="charmTake">Take the charm</button><button class="btn small" id="charmLeave">Leave it</button></div>` : ''}
      <div class="row" style="margin-top:10px;align-items:flex-end">${pokerHTML(st.pocket, 'mini')}<span class="grow"></span>${P.cards.length ? '<button class="btn" id="spSkip">Skip the cards</button>' : ''}</div></div>`;
    box.classList.remove('hidden');
    box.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { Snd.cash(); act({ t: 'spoil', i: +b.dataset.sp, how: b.dataset.how }); });
    box.querySelectorAll('[data-spgear]').forEach(s => s.onchange = () => { if (!s.value) return; Snd.cash(); act({ t: 'spoil', i: +s.dataset.spgear, how: 'equip', who: s.value === 'stash' ? undefined : s.value }); });
    const sk = $('#spSkip'); if (sk) sk.onclick = () => { Snd.click(); act({ t: 'spoil', skip: true }); };
    const ct = $('#charmTake'); if (ct) ct.onclick = () => { Snd.whistle(); act({ t: 'charm', take: true }); };
    const cl = $('#charmLeave'); if (cl) cl.onclick = () => act({ t: 'charm', take: false });
    $('#spDeck').onclick = () => deckViewer('deck');
  }
  // the hideout's cards: burn one a stay, practise (upgrade) one for every day lain low, the poker hand
  function campfireHTML() {
    const st = S.st, H = st.hideout;
    return `<div class="paper sheet campfire"><div class="row"><h2 style="margin:0">Around the campfire: your cards</h2><span class="grow"></span><button class="btn small" id="cfDeck">🂠 See the deck (${st.deck.length})</button></div>
      <p class="muted" style="margin:4px 0 8px">Burn a card you don't want (once a stay): a thinner deck draws its best cards more often. Every day you lie low you can practise one card (upgrade it +). Cash your poker hand in at the trading counter in town.</p>
      <div class="row"><button class="btn small" id="cfBurn" ${H.burnt || st.deck.length <= C.SHOP.minDeck ? 'disabled' : ''}>🔥 Burn a card${H.burnt ? ' (done this stay)' : ''}</button><button class="btn small ${H.practice ? 'go' : ''}" id="cfPrac" ${H.practice ? '' : 'disabled'}>✒️ Practise a card${H.practice ? ` (${H.practice})` : ' (lie low first)'}</button></div>
      <div style="margin-top:8px">${pokerHTML(st.pocket, 'run')}</div>${pocketTools()}${(st.charms || []).length ? `<div class="charms">${st.charms.map(charmHTML).join('')}</div>` : ''}</div>`;
  }
  // held gear cards can be worn, held tricks can go back in the deck
  function pocketTools() {
    const st = S.st, a = alive(), g = st.pocket.filter(c => Dk.kindOf(c) === 'gear'), t = st.pocket.filter(Dk.isTrick);
    if (!g.length && !t.length) return '';
    return `<div class="row pkTools">${g.map(c => `<select data-pkgear="${c.id}" aria-label="Wear the ${esc(Dk.name(c))}"><option value="">Wear ${esc(Dk.corner(c))} ${esc(Dk.name(c))}…</option>${a.map(o => `<option value="${o.id}" ${o.gear.length >= OT.slots(o) ? 'disabled' : ''}>${esc(short(o))}</option>`).join('')}<option value="stash">the stash</option></select>`).join('')}${t.map(c => `<button class="btn small" data-unhold="${c.id}">↩ ${esc(Dk.corner(c))} ${esc(Dk.name(c))} back in the deck</button>`).join('')}</div>`;
  }
  function bindPocketTools() {
    document.querySelectorAll('[data-pkgear]').forEach(s => s.onchange = () => { if (!s.value) return; Snd.click(); act({ t: 'pocketgear', cid: s.dataset.pkgear, who: s.value === 'stash' ? undefined : s.value }); });
    document.querySelectorAll('[data-unhold]').forEach(b => b.onclick = () => { Snd.click(); act({ t: 'unhold', cid: b.dataset.unhold }); });
  }
  function bindCampfire() {
    $('#cfDeck').onclick = () => deckViewer('deck');
    $('#cfBurn').onclick = () => pickCard('Burn which card?', {}, cid => { Snd.fuse && Snd.fuse(); act({ t: 'burn', cid }); });
    $('#cfPrac').onclick = () => pickCard('Practise which card? (upgrade +)', { f: c => !c.up }, cid => { Snd.whistle(); act({ t: 'practise', cid }); });
    bindPocketTools();
  }
  // the trading counter (town): cash the poker hand in for credits, trade credits for gear, charms and services
  let counterSel = null;
  function counterHTML() {
    const st = S.st, T = st.town, a = alive(), P = st.pocket;
    if (!counterSel || [...counterSel].some(id => !P.some(c => c.id === id))) { const ev = Dk.evaluate(P, st.charms); counterSel = new Set(ev && ev.used ? ev.used : []); }
    const selCards = P.filter(c => counterSel.has(c.id)), sev = selCards.length ? Dk.evaluate(selCards, st.charms) : null;
    const can = t => Dk.creditFor(st, t) >= 0;
    const who = (k, i) => `<select data-trwho="${i}" aria-label="Who gets it"><option value="">to the stash</option>${a.map(o => `<option value="${o.id}" ${o.gear.length >= OT.slots(o) ? 'disabled' : ''}>${esc(short(o))}${o.gear.length >= OT.slots(o) ? ' (full)' : ''}</option>`).join('')}</select>`;
    const stock = C.TIERS.concat(['charm']).map(tier => {
      const items = T.stock.map((it, i) => [it, i]).filter(([it]) => it.tier === tier); if (!items.length) return '';
      return `<div class="tierRow"><h4 style="color:${C.TIER[tier].color}">${esc(C.TIER[tier].name)}</h4><div class="stock">${items.map(([it, i]) => it.charm
        ? `<div class="item stockItem t-charm ${it.sold ? 'sold' : ''}">${charmHTML(it.charm)}<button class="btn small" data-tr="${i}" ${it.sold || !can('charm') ? 'disabled' : ''}>${it.sold ? 'Traded' : 'Trade a charm credit'}</button></div>`
        : `<div class="item stockItem t-${tier} ${it.sold ? 'sold' : ''}"><b><span class="gi">${C.GEAR[it.k].icon}</span> ${esc(C.GEAR[it.k].name)}</b><small>${esc(C.GEAR[it.k].text)}</small><div class="row">${it.sold ? '<span class="tag">Traded</span>' : who(it.k, i) + `<button class="btn small" data-tr="${i}" ${can(tier) ? '' : 'disabled'}>Trade</button>`}</div></div>`).join('')}</div></div>`;
    }).join('');
    const hurt = a.filter(o => o.hp < o.maxHp);
    const svc = Object.entries(C.SERVICES).map(([k, V]) => `<div class="item stockItem t-${V.tier}"><b>${V.icon} ${esc(V.name)}</b> <small style="color:${C.TIER[V.tier].color}">${esc(C.TIER[V.tier].name)}</small><small>${esc(V.text)}</small><div class="row">${k === 'doctor' ? (hurt.length ? hurt.map(o => `<button class="btn small" data-svc="doctor" data-who="${o.id}" ${can(V.tier) ? '' : 'disabled'}>${esc(short(o))}</button>`).join('') : '<small>Nobody is hurt.</small>') : `<button class="btn small" data-svc="${k}" ${can(V.tier) ? '' : 'disabled'}>Trade</button>`}</div></div>`).join('');
    return `<div class="paper sheet counter"><div class="row"><h2 style="margin:0">The trading counter</h2><span class="grow"></span><button class="btn small" id="payBtn">💰 What hands pay</button><button class="btn small" id="ctDeck">🂠 Your cards</button></div>
      <p class="muted" style="margin:4px 0 8px">The store doesn't take money any more. Cash in a poker hand for <b>trade credits</b>, then trade the credits for gear, charms and services. Better hands, better credits. Even one card gets you a basic credit (bandages, or the doctor).</p>
      <div class="cols"><div><h3>Your poker hand <small class="muted">(tap cards to choose what to cash in)</small></h3>${pokerHTML(P, 'town', { sel: counterSel, pick: true })}
        <div class="row" style="margin-top:6px"><button class="btn go" id="cashBtn" ${selCards.length ? '' : 'disabled'}>${sev ? `Cash in ${esc(sev.desc.toLowerCase())}` : 'Pick cards to cash in'}</button>${sev ? `<span>for ${payTown(sev)}</span>` : ''}</div>${pocketTools()}</div>
        <div><h3>Your credits</h3><div class="credits">${(st.credits || []).length ? st.credits.map(credHTML).join(' ') : '<span class="muted">None yet.</span>'}</div><small class="muted">A credit buys one thing of its tier or lower; spend it lower and you keep a credit of the lower tier. Credits keep from town to town.</small></div></div>
      <h3 style="margin-top:10px">In stock at ${esc(T.name)}</h3>${stock}<h3>Services</h3><div class="stock">${svc}</div></div>`;
  }
  function bindCounter() {
    document.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const id = b.dataset.pk; if (counterSel.has(id)) counterSel.delete(id); else counterSel.add(id); Snd.click(); show(); });
    const cb = $('#cashBtn'); if (cb) cb.onclick = () => { const ids = [...counterSel]; counterSel = null; if (act({ t: 'cashin', ids })) { Snd.cash(); const f = S.st.fx.find(x => x.k === 'cashin'); if (f) toast(`${f.ev.desc}: ${f.pay.length} credit${f.pay.length > 1 ? 's' : ''}.`); } };
    document.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { const i = +b.dataset.tr, w = document.querySelector(`[data-trwho="${i}"]`); if (act({ t: 'trade', i, who: w && w.value ? w.value : undefined })) Snd.cash(); });
    document.querySelectorAll('[data-svc]').forEach(b => b.onclick = () => { const k = b.dataset.svc;
      if (k === 'remove') return pickCard('Burn which card?', {}, cid => act({ t: 'trade', svc: 'remove', cid }) && Snd.cash());
      if (k === 'upgrade') return pickCard('Mark which card? (upgrade +)', { f: c => !c.up, pocket: true }, cid => act({ t: 'trade', svc: 'upgrade', cid }) && Snd.cash());
      if (act({ t: 'trade', svc: k, who: b.dataset.who })) Snd.cash(); });
    $('#payBtn').onclick = () => deckViewer('pay'); $('#ctDeck').onclick = () => deckViewer('deck');
    bindPocketTools();
  }

  // ---------- the hand in a heist or getaway ----------
  let cardKey = '';
  function cardbar() {
    const st = S.st, sc = st.scene, K = sc && sc.cards, el = $('#cardbar'); if (!K) { el.innerHTML = ''; return; }
    const key = [K.nerve, K.max, K.hand.map(c => c.id).join(), K.pocket.map(c => c.id).join(), sc.alarm, S.armed, K.draw.length].join('|');
    if (key === cardKey) return; cardKey = key;
    const ev = Dk.evaluate(K.pocket, sc.charms), cashOk = ev && ev.rank >= 1;
    const nerve = Array.from({ length: Math.max(K.max, K.nerve) }, (_, i) => `<i class="${i < K.nerve ? 'on' : ''}"></i>`).join('');
    const hand = K.hand.map((c, i) => { const why = Dk.whyNot(st, sc, c); return cardHTML(c, { size: 'sm', cls: (why ? 'dim' : '') + (S.armed === 'card:' + c.id ? ' armed' : ''), attrs: `data-hc="${c.id}" role="button" tabindex="0" aria-label="F${i + 1}: ${esc(Dk.name(c))}${why ? ' (' + esc(why) + ')' : ''}"`,
      extra: `<span class="fk">F${i + 1}</span><span class="hold" data-hold="${c.id}" role="button" tabindex="0" title="Hold it for your poker hand (Shift+F${i + 1})">🃏</span>` }); }).join('');
    el.innerHTML = `<div class="cbTop"><span class="nerve" title="Nerve: cards cost nerve. +1 every ${(sc.charms || []).includes('watch') ? C.NERVE.watch : C.NERVE.every} s, +1 when the alarm rings">Nerve ${nerve}</span>
      <div class="pkZone" title="Your poker hand: drag a card here to hold it">${K.pocket.map(c => `<span class="pc s-${c.s || 'j'}">${esc(Dk.corner(c))}</span>`).join('')}${'<span class="pc empty"></span>'.repeat(Math.max(0, 5 - K.pocket.length))}<small>${K.pocket.length ? esc(ev.desc) : 'poker hand'}</small></div>
      ${cashOk ? `<button class="btn small go" id="cashScene" title="Cash in the poker hand now (Shift+C): ${esc(C.PAY_SCENE[ev.rank].text)}">💰 ${esc(C.PAY_SCENE[ev.rank].name)}</button>` : ''}<button class="sbtn small" id="deckBtn" title="Your cards (Shift+D)" aria-label="Your cards">🂠<small>${K.draw.length}</small></button></div>
      <div class="hand">${hand || '<small class="muted">No cards in hand. More come every few seconds.</small>'}</div>`;
    el.querySelectorAll('[data-hc]').forEach(b => bindHandCard(b));
    el.querySelectorAll('[data-hold]').forEach(b => b.onclick = e => { e.stopPropagation(); keepCard(b.dataset.hold); });
    const cs = $('#cashScene'); if (cs) cs.onclick = () => cashScene();
    $('#deckBtn').onclick = () => { setPaused(true); deckViewer('deck'); };
  }
  function bindHandCard(b) {
    let d = null;
    b.addEventListener('pointerdown', e => { if (e.target.closest('[data-hold]')) return; d = { x: e.clientX, y: e.clientY, id: b.dataset.hc, drag: false }; b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointermove', e => {
      if (!d) return; if (!d.drag && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) { d.drag = true; d.ghost = b.cloneNode(true); d.ghost.classList.add('ghost'); document.body.appendChild(d.ghost); }
      if (d.drag) { d.ghost.style.left = (e.clientX - 37) + 'px'; d.ghost.style.top = (e.clientY - 52) + 'px'; }
    });
    const end = e => { if (!d) return; const D_ = d; d = null; if (D_.ghost) D_.ghost.remove();
      if (!D_.drag) return tapCard(D_.id);
      const at = document.elementFromPoint(e.clientX, e.clientY);
      if (at && at.closest('.pkZone')) return keepCard(D_.id);
      if (at && at.id === 'cv') { const r = $('#cv').getBoundingClientRect(), [wx, wy] = R.toWorld(e.clientX - r.left, e.clientY - r.top); return playCardAt(D_.id, wx, wy, true); } };
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', () => { if (d && d.ghost) d.ghost.remove(); d = null; });
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapCard(b.dataset.hc); } });
  }
  const handCard = cid => { const K = S.st.scene && S.st.scene.cards; return K && K.hand.find(c => c.id === cid); };
  function tapCard(cid) {
    const st = S.st, sc = st.scene, c = handCard(cid); if (!c) return;
    const why = Dk.whyNot(st, sc, c); if (why) { toast(`${Dk.name(c)}: ${why}`); return; }
    const tg = C.CARDS[c.k].target, us = selUnits();
    if (tg === 'none') return playCard(c, {});
    if (tg === 'gang' && us.length === 1) return playCard(c, { tid: us[0].id });
    if (S.armed === 'card:' + cid) { disarm(); cardKey = ''; return cardbar(); }
    S.armed = 'card:' + cid; R.setArmed('card'); cardKey = ''; cardbar(); acts();
    hint(`<b>${esc(Dk.name(c))}</b>: ${{ tile: 'click (or tap) the spot', law: 'click a lawman', gang: 'click one of your outlaws', door: 'click a locked door', loot: 'click a safe or strongbox', blast: 'click a safe, strongbox, locked door or wall' }[tg]}. Esc to cancel.`);
  }
  function playCard(c, o) {
    const st = S.st, sc = st.scene; sc.cardWhy = null;
    const ok = Sc.order(st, Object.assign({ t: 'card', cid: c.id }, o));
    if (!ok) { toast(`${Dk.name(c)}: ${sc.cardWhy || Dk.whyNot(st, sc, c) || 'can\'t be played there.'}`); return false; }
    Snd.cash ? Snd.cash() : Snd.click(); disarm(); cardKey = ''; cardbar(); acts(); return true;
  }
  function playCardAt(cid, wx, wy, drop) {
    const st = S.st, c = handCard(cid); if (!c) return;
    const why = Dk.whyNot(st, st.scene, c); if (why) { toast(`${Dk.name(c)}: ${why}`); return; }
    const tg = C.CARDS[c.k].target, hit = R.unitAt(wx, wy);
    if (tg === 'none') return playCard(c, {});
    if (tg === 'gang') { const u = hit && hit.side === 'gang' ? hit : drop ? null : selUnits()[0]; if (!u) return toast('Drop it on one of your outlaws.'); return playCard(c, { tid: u.id }); }
    if (tg === 'law') { if (!hit || hit.side !== 'law') return toast('Drop it on a lawman.'); return playCard(c, { tid: hit.id }); }
    return playCard(c, { x: Math.floor(wx), y: Math.floor(wy) });
  }
  function keepCard(cid) {
    const st = S.st, sc = st.scene, c = handCard(cid); if (!c) return;
    if (sc.cards.pocket.length >= C.SHOP.pocket) return toast('Your poker hand is full (5). Cash it in, or play cards instead.');
    Sc.order(st, { t: 'keep', cid }); Snd.click(); const ev = Dk.evaluate(sc.cards.pocket, sc.charms); toast(`Held ${Dk.corner(c)} ${Dk.name(c)}. Poker hand: ${ev.desc}.`); if (S.armed === 'card:' + cid) disarm(); cardKey = ''; cardbar();
  }
  function cashScene() {
    const st = S.st, sc = st.scene; if (!sc || !sc.cards) return;
    const ev = Dk.evaluate(sc.cards.pocket, sc.charms); if (!ev || ev.rank < 1) return toast('A pair or better cashes in during a job.');
    if (Sc.order(st, { t: 'cash' })) { Snd.cash(); Snd.whistle && setTimeout(Snd.whistle, 150); cardKey = ''; cardbar(); squadKey = ''; squad(); }
  }

  // =================== the action scene ===================
  function enterScene() {
    $('#run').classList.add('hidden'); $('#scene').classList.remove('hidden'); $('#ev').classList.add('hidden');
    Snd.ambient(null);
    if (!R) { R = Rn.Scene($('#cv'), { onFx, label: true, badges: 'gang', insets: () => ({ top: $('#sTop').offsetHeight || 0, bottom: $('#sBottom').offsetHeight || 0 }) }); bindScene(); }
    R.resize(); R.setState(S.st);
    const sc = S.st.scene, from = S.sceneRef; S.sceneRef = sc;
    if (from && from !== sc && from.mode === 'heist' && sc.mode === 'chase' && !sc.ambush) { const g = Sc.gang(sc).filter(u => !u.dead), n = g.reduce((a, u) => a + (u.bags || 0), 0), v = g.reduce((a, u) => a + (u.loot || 0), 0); flowToast(n ? `Out with ${n} bag${n > 1 ? 's' : ''} (${hm(v)}). Now get them to the hideout.` : 'Out with nothing. Now get to the hideout.', n ? 'in' : 'out'); }
    if (!R.sel.size) { const g = Sc.activeGang(sc); if (g[0]) R.sel = new Set([g[0].id]); }
    S.armed = null; R.setArmed(null);
    if (sc.mode === 'chase' && sc.t === 0) { Snd.hooves(10); Snd.neigh(); }
    cardKey = ''; sTop(); squad(); cardbar(); acts(); R.fit(true); startLoop();
    S.followId = null; hideCard(); $('#chkPop').classList.add('hidden'); renderCoach(); tourSync();
    if (!store.get('ot:keysHint', false) && !S.tour) { store.set('ot:keysHint', true); const h = document.createElement('div'); h.className = 'firstHint'; h.innerHTML = 'Press <b>1–5</b> to pick a rider (twice to follow them), <b>Space</b> to pause, <b>?</b> for all the keys.'; $('#scene').appendChild(h); setTimeout(() => h.remove(), 9000); }
  }
  function startLoop() { if (S.raf) return; S.last = performance.now(); S.acc = 0; S.raf = requestAnimationFrame(loop); }
  function stopLoop() { if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; }
  function loop(now) {
    S.raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - S.last) / 1000); S.last = now;
    const st = S.st; if (!st || !st.scene) { stopLoop(); show(); return; }
    if (!S.paused && !GameSave.isPausedOpen() && !document.querySelector('.overlay')) {
      S.acc += dt; let n = 0;
      while (S.acc >= Sc.DT && n < 6) { S.acc -= Sc.DT; n++; OT.apply(st, { t: 'step', n: 1 }); if (!st.scene) break; if (S.paused) break; }
      if (!st.scene) { stopLoop(); save(); sceneDone(); return; }
      if (st.scene !== S.sceneRef) { save(); enterScene(); return; } // the heist handed over to the getaway in this step: draw the new scene
      S.saveT += dt; if (S.saveT > 3) { S.saveT = 0; save(); }
    }
    if (VSU()) VSU().frame(dt, S.paused);
    if (S.followId) { const u = Sc.byId(st.scene, S.followId); if (!u || u.out || u.dead) S.followId = null; else { R.cam.x += (u.x * Rn.TS - R.cam.x) * Math.min(1, dt * 6); R.cam.y += (u.y * Rn.TS - R.cam.y) * Math.min(1, dt * 6); R.cam.user = 0.5; } }
    R.frame(S.paused ? 1 : Math.min(1, S.acc / Sc.DT), dt);
    S.hudT += dt; if (S.hudT > 0.12) { S.hudT = 0; sTop(); squad(); cardbar(); if (S.tour && !$('#coach').classList.contains('hidden')) reHi(); }
    S.expT = (S.expT || 0) + dt; if (S.expT > 0.5 && st.scene) { S.expT = 0; renderCoach(); drawIntents(); tourSync(); if (S.cardUid && !$('#tip').classList.contains('hidden')) { const c = Hp.unitCard(gv(), S.cardUid); if (c) { const el = $('#tip'), x = parseFloat(el.style.left), y = parseFloat(el.style.top); showCard(c); el.style.left = x + 'px'; el.style.top = y + 'px'; } } }
  }
  function sceneDone() {
    const st = S.st; hideCard(); if (R && R.setIntents) R.setIntents([]);
    if (st.phase === 'hideout' && st.pendingLoot) flowToast(`${hm(st.pendingLoot)} safe at the hideout: fence it in town.`, 'in');
    if (st.phase === 'chase') { toast('The gang breaks for the hills. Ride!'); return show(); }
    if (st.phase === 'hideout') { Snd.paper(); return show(); }
    show();
  }
  function setPaused(p, auto) {
    if (p && !S.paused && VSU() && !VSU().pauseOk(auto)) return;
    S.paused = p; $('#pausedBanner').classList.toggle('hidden', !p); sTop();
    if (p) save();
  }
  function onFx(f) {
    const sc = S.st.scene;
    switch (f.k) {
      case 'shot': { const u = sc && Sc.byId(sc, f.from); Snd.shot(u && (u.k === 'sniper' || u.k === 'cav')); if (f.hit) setTimeout(Snd.hit, 60); else if (Math.random() < 0.3) Snd.ricochet(); break; }
      case 'boom': Snd.boom(); break;
      case 'train': Snd.whistle && Snd.whistle(); Snd.hooves && Snd.hooves(10); break;
      case 'fuse': case 'toss': Snd.fuse(); break;
      case 'alarm': Snd.bell(); break;
      case 'grab': { Snd.coins(); const g = sc && Hp.grabFlow(sc, f); if (g) { flowToast(g.text, g.amount < 0 ? 'out' : 'in'); if (R.float) R.float(f.x + 0.5, f.y, (g.amount < 0 ? '−' : '+') + hm(Math.abs(g.amount)).replace('-', ''), g.amount < 0 ? '#ff9a7a' : '#ffe08a'); $('#sTop').classList.add('bump'); setTimeout(() => $('#sTop').classList.remove('bump'), 700); } break; }
      case 'kick': Snd.kick(); break;
      case 'open': Snd.lock(); break;
      case 'knock': Snd.thud(); break;
      case 'wave': Snd.hooves(6); setTimeout(Snd.neigh, 200); break;
      case 'ride': Snd.hooves(5); break;
      case 'drop': { Snd.thud(); const g = sc && Hp.dropFlow(sc, f); if (g) flowToast(g.text, 'out'); break; }
      case 'horse': Snd.neigh(); break;
      case 'say': if (f.id && sc) { const u = Sc.byId(sc, f.id); if (u && u.side === 'law' && /Hey|What|Help|There/.test(f.text)) Snd.shout(); } ticker(f.text); break;
      case 'pause': if (S.autoPause && !S.paused && (!VSU() || VSU().pauseOk(true, true))) { setPaused(true, true); toast(f.why === 'alarm' ? 'The alarm is up! Paused: give your orders.' : f.why === 'dead' ? 'An outlaw is dead. Paused.' : 'An outlaw is down! Paused.'); } break;
    }
  }
  function ticker(text) {
    const t = $('#ticker'); const d = document.createElement('div'); d.textContent = text; t.appendChild(d);
    while (t.children.length > 6) t.removeChild(t.firstChild);
    setTimeout(() => d.remove(), 9000);
  }
  function sTop() {
    const st = S.st, sc = st.scene; if (!sc) return;
    const secs = Math.floor(sc.t / Sc.TPS), clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    let mid;
    if (sc.mode === 'heist') {
      const carried = Sc.gang(sc).reduce((a, u) => a + (u.dead ? 0 : u.loot), 0), left = sc.loot.reduce((a, l) => a + l.bags * l.val, 0);
      const wave = sc.alarm ? Math.max(0, Math.ceil((sc.nextWave - sc.t) / Sc.TPS)) : null;
      mid = sc.alarm ? `<span class="alarmTag">ALARM</span><div class="meter"><small>Next law in</small><b>${wave > 900 ? '—' : wave + ' s'}</b></div>`
        : `<div class="meter"><small>Suspicion ${Math.round(sc.susp)} / 100</small><div class="bar"><i style="width:${sc.susp}%"></i></div></div>`;
      mid += `<div class="meter"><small>Carried · left</small><b>${money(carried)} · ${money(left)}</b></div>`;
    } else {
      const g = Sc.gang(sc).filter(u => !u.dead && !u.down), lead = g.length ? Math.max(...g.map(u => u.x)) : 0;
      const posse = sc.units.filter(u => Sc.hostile(u) && u.st === 'alert').length, coming = sc.queue.filter(q => !q.done).length;
      const bags = Sc.gang(sc).reduce((a, u) => a + (u.dead || u.down ? 0 : u.bags), 0);
      mid = `<div class="meter"><small>To the hideout</small><div class="bar"><i style="width:${Math.min(100, 100 * lead / (sc.w - 1))}%;background:var(--sage)"></i></div></div><div class="meter"><small>Posse</small><b>${posse} riding${coming ? ` · ${coming} more coming` : ''}</b></div><div class="meter"><small>Bags</small><b>${bags}${sc.drops.filter(d => !d.gone).length ? ` · ${sc.drops.filter(d => !d.gone).length} dropped` : ''}</b></div>`;
    }
    if (VSU()) mid += VSU().topExtra();
    $('#sTop').innerHTML = `<button class="sbtn" id="pBtn" aria-label="${S.paused ? 'Resume' : 'Pause'}">${S.paused ? '▶' : '⏸'}</button><h3>${esc(sc.name)}</h3><small style="color:#d9b98a">${clock}</small>${mid}<span class="grow" style="flex:1"></span><button class="sbtn" id="kBtn" aria-label="Keyboard controls" title="Keys (?)">⌨</button><button class="sbtn" id="fBtn" aria-label="Snap the camera back" title="Snap back (F)">🎯</button><button class="sbtn" id="smBtn" aria-label="Menu">☰</button>`;
    $('#pBtn').onclick = () => setPaused(!S.paused); $('#fBtn').onclick = () => { S.followId = null; R.fit(true); }; $('#kBtn').onclick = () => keysSheet(); $('#smBtn').onclick = () => { setPaused(true); menu(); };
  }
  let squadKey = '';
  function squad() {
    const sc = S.st.scene; if (!sc) return;
    const g = Sc.gang(sc);
    const key = g.map(u => [u.id, u.hp, u.bags, u.down, u.out, u.dead, u.busy && u.busy.kind, u.ord && (u.ord.kind || u.ord.t), R.sel.has(u.id), u.hold, u.halt, u.mounted].join()).join('|');
    if (key === squadKey) return; squadKey = key;
    $('#squad').innerHTML = g.map((u, i) => {
      const o = S.st.crew.find(c => c.id === u.oid), status = u.dead ? 'dead' : u.down ? 'DOWN' : u.out ? (sc.mode === 'chase' ? 'escaped' : 'rode out') : u.busy ? u.busy.kind : u.ord ? (u.ord.kind || u.ord.t) : sc.mode === 'chase' ? (u.halt ? 'halted' : 'riding') : 'ready';
      const live = !u.out && !u.dead && !u.down, minis = live ? miniActs(u).map(m => `<span class="mb" role="button" tabindex="0" data-mini="${m.id}" data-mu="${u.id}" title="${esc(m.label)}${m.key ? ' (' + m.key + ')' : ''}" aria-label="${esc(u.name.split(' ')[0] + ': ' + m.label)}">${m.icon}</span>`).join('') : '';
      return `<button class="sq ${R.sel.has(u.id) ? 'on' : ''} ${u.down || u.dead ? 'down' : ''} ${u.out ? 'out' : ''}" data-u="${u.id}" style="--c:${C.ROLES[u.k].color}" aria-label="${i + 1}: ${esc(u.name)}"><span class="num" aria-hidden="true">${i + 1}</span>${pf(o, { mood: u.down ? 'hurt' : sc.alarm ? 'grin' : 'calm', mask: sc.combat })}<span><b>${esc(u.name.split(' ')[0])}</b> ${pips(u.hp, u.max)}<br><span class="k">${C.ROLES[u.k].icon} ${esc(status)}${u.bags ? ` · ${u.bags} bag${u.bags > 1 ? 's' : ''}` : ''}${sc.mode === 'chase' && !u.mounted && !u.out ? ' · on foot' : u.horse === 1 ? ' · horse hurt' : ''}${u.hold ? ' · holding fire' : ''}</span></span>${minis ? `<span class="minis">${minis}</span>` : ''}</button>`;
    }).join('');
    $('#squad').querySelectorAll('[data-u]').forEach(b => {
      let press = null;
      b.onclick = e => { if (e.target.closest('[data-mini]')) return; if (b.longed) { b.longed = false; return; } const now = performance.now(), id = b.dataset.u, L = S.lastCard; if (L && L.id === id && now - L.t < 400) { S.lastCard = null; follow(id); return; } S.lastCard = { id, t: now }; select(id, e.shiftKey); };
      b.addEventListener('pointerdown', e => { if (e.target.closest('[data-mini]')) return; clearTimeout(press); press = setTimeout(() => { b.longed = true; riderMenu(b.dataset.u); }, 550); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, () => clearTimeout(press)));
    });
    $('#squad').querySelectorAll('[data-mini]').forEach(m => m.onclick = e => { e.stopPropagation(); mini(m.dataset.mu, m.dataset.mini); });
    quick(); acts();
  }
  // the rider's most useful orders, right on their crew card
  function miniActs(u) {
    const st = S.st, sc = st.scene, out = [];
    if (sc.mode === 'heist') {
      const role = { hands: { id: 'crack', icon: '🗝️', label: 'Crack a safe', key: 'C' }, talker: { id: 'talk', icon: '🎩', label: 'Talk', key: 'T' }, bulk: { id: 'knock', icon: '👊', label: 'Knock out', key: 'K' }, sniper: { id: 'shoot', icon: '🎯', label: 'Shoot', key: 'E' },
        doc: { id: 'patch', icon: '🩺', label: 'Help up / patch', key: 'V' }, demo: { id: 'blast', icon: '🧨', label: 'Blast', key: 'X' }, brains: !sc.planUsed ? { id: 'plan', icon: '🧠', label: 'Stick to the plan', key: 'P' } : { id: 'crack', icon: '🔐', label: 'Crack a safe', key: 'C' },
        scout: { id: 'knock', icon: '👊', label: 'Knock out', key: 'K' }, wrangler: { id: 'crack', icon: '🔐', label: 'Crack a safe', key: 'C' } }[u.k];
      if (role) out.push(role);
      if (u.k !== 'doc' && Sc.gang(sc).some(g => g.down && !g.dead)) out.push({ id: 'patch', icon: '🩹', label: 'Help a friend up', key: 'V' });
      out.push({ id: 'ride', icon: '🐎', label: 'Ride out', key: 'R' });
    } else {
      out.push({ id: 'halt', icon: u.halt ? '▶' : '✋', label: u.halt ? 'Ride on' : 'Halt and fight', key: 'G' });
      if (u.bags) out.push({ id: 'drop', icon: '💰', label: 'Drop a bag', key: 'B' });
      if (Sc.dynN(st, u)) out.push({ id: 'throw', icon: '🧨', label: 'Throw dynamite', key: 'Z' });
    }
    return out.slice(0, 3);
  }
  // a mini order: select that rider and do it (or arm it, so the next click picks the target)
  function mini(uid, id) {
    const st = S.st, sc = st.scene, u = Sc.byId(sc, uid); if (!u || u.out || u.dead || u.down) return;
    R.sel = new Set([uid]); squadKey = '';
    if (id === 'patch') { const d = Sc.gang(sc).filter(g => g !== u && g.down && !g.dead).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0]; if (d) { Sc.order(st, { who: uid, t: 'act', kind: 'patch', tid: d.id, x: Sc.T(d.x), y: Sc.T(d.y) }); Snd.order(); toast(`${u.name.split(' ')[0]} runs to help ${d.name.split(' ')[0]} up.`); squad(); return; } }
    if (id === 'crack') { const L = sc.loot.filter(l => !l.open && !l.lock && Sc.besideTile(sc, u, l.x, l.y, 1)).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
      if (L && Sc.order(st, { who: uid, t: 'act', kind: 'crack', x: L.x, y: L.y })) { Snd.order(); toast(`${u.name.split(' ')[0]} goes to crack the ${C.LOOT[L.c].name.toLowerCase()}.`); squad(); return; }
      S.armed = 'crack'; R.setArmed('crack'); squad(); return; }
    squad(); button(id);
  }
  function riderMenu(uid) {
    const sc = S.st.scene, u = Sc.byId(sc, uid); if (!u || u.out || u.dead) return;
    select(uid, false); setPaused(true);
    const o = overlay(`<h2>${esc(u.name)}</h2><small>${C.ROLES[u.k].icon} ${C.ROLES[u.k].name}. Pick an order; the game is paused.</small><div class="riderActs">${$('#acts').innerHTML}</div><div class="row" style="margin-top:10px"><button class="btn" id="rmFollow">🎥 Follow with the camera</button><span class="grow"></span><button class="btn" data-close>Close</button></div>`);
    o.querySelectorAll('[data-a]').forEach(x => x.onclick = () => { o.remove(); button(x.dataset.a); });
    o.querySelector('#rmFollow').onclick = () => { o.remove(); follow(uid); };
  }
  function follow(id) { const u = Sc.byId(S.st.scene, id); if (!u || u.out || u.dead) return; select(id, false); S.followId = id; toast(`Following ${u.name.split(' ')[0]}. Pan or press F to stop.`); }
  // all-the-gang buttons above the crew cards
  let quickKey = '';
  function quick() {
    const sc = S.st.scene, g = Sc.activeGang(sc), allHold = g.length && g.every(u => u.hold), k = [sc.mode, allHold, g.length].join();
    if (k === quickKey) return; quickKey = k;
    $('#quick').innerHTML = `<button class="btn dark" data-q="all">👥 All <kbd>\`</kbd></button>${sc.mode === 'heist' ? '<button class="btn dark" data-q="ride">🐎 All: ride out</button>' : '<button class="btn dark" data-q="ride">▶ All: ride on</button>'}<button class="btn dark" data-q="hold">${allHold ? '🔫 All: fire at will' : '🤫 All: hold fire'}</button><button class="btn dark" data-q="keys">⌨ Keys <kbd>?</kbd></button>`;
    $('#quick').querySelectorAll('[data-q]').forEach(b => b.onclick = () => quickDo(b.dataset.q));
  }
  function quickDo(q) {
    const st = S.st, sc = st.scene, g = Sc.activeGang(sc); if (q === 'keys') return keysSheet(); if (!g.length) return;
    Snd.click();
    if (q === 'all') { R.sel = new Set(g.map(u => u.id)); squadKey = ''; return squad(); }
    if (q === 'ride') { if (sc.mode === 'heist') return rideOut(g); Sc.order(st, { who: g.map(u => u.id), t: 'halt', on: false }); toast('Everyone rides on!'); squadKey = ''; return squad(); }
    if (q === 'hold') { const on = !g.every(u => u.hold); Sc.order(st, { who: g.map(u => u.id), t: 'hold', on }); toast(on ? 'Everyone holds fire.' : 'Everyone fires at will.'); squadKey = ''; quickKey = ''; return squad(); }
  }
  // the keyboard cheat sheet (? or the ⌨ button)
  function keysSheet() {
    if (S.st && S.st.scene && !S.paused) setPaused(true);
    const r = (k, t) => `<tr><td>${k}</td><td>${t}</td></tr>`;
    return overlay(`<div class="keys"><h2>Controls</h2><p class="muted" style="margin:0">The game is paused while this is open.</p>
      <h3>Your riders</h3><table>${r('<kbd>1</kbd>–<kbd>5</kbd>', 'Pick that rider (the number on their badge and crew card)')}${r('<kbd>1</kbd> <kbd>1</kbd>', 'Press a number twice quickly: centre the camera on them and follow (double-click or double-tap their card does the same)')}
        ${r('<kbd>Shift</kbd>+<kbd>1</kbd>–<kbd>5</kbd>', 'Add or remove that rider from the selection')}${r('<kbd>`</kbd> or <kbd>Ctrl</kbd>+<kbd>A</kbd>', 'Select the whole crew')}${r('<kbd>Tab</kbd> / <kbd>Shift</kbd>+<kbd>Tab</kbd>', 'Next / previous rider')}
        ${r('<kbd>Shift</kbd>+<kbd>6</kbd>–<kbd>9</kbd>', 'Save the selection as group 6, 7, 8 or 9 (Ctrl+number would switch browser tabs)')}${r('<kbd>6</kbd>–<kbd>9</kbd>', 'Pick that group again')}
        ${r('Long-press a card', 'On a tablet or phone: that rider\'s orders')}</table>
      <h3>Orders</h3><table>${r('Right-click', 'Move there, or use what\'s there (crack the safe, grab the loot, talk to the clerk, shoot the guard, ride out from the horses)')}${r('<kbd>Shift</kbd>+right-click', 'Queue it: do this after what they\'re doing now (a dotted line shows the queue)')}
        ${r('<kbd>C</kbd>', 'Crack a safe')}${r('<kbd>Q</kbd>', 'Pick a lock (or force a door)')}${r('<kbd>T</kbd> · <kbd>K</kbd>', 'Talk · knock out')}${r('<kbd>X</kbd> · <kbd>Z</kbd>', 'Blast with dynamite · throw a stick')}${r('<kbd>E</kbd>', 'Shoot')}${r('<kbd>V</kbd>', 'Patch up or help a friend up')}
        ${r('<kbd>P</kbd>', 'Brains: stick to the plan')}${r('<kbd>R</kbd>', 'Ride out (heist)')}${r('<kbd>G</kbd> · <kbd>B</kbd>', 'Halt and fight · drop a bag (getaway)')}${r('<kbd>H</kbd>', 'Hold fire / fire at will')}${r('<kbd>Shift</kbd>+<kbd>S</kbd>', 'Stop')}${r('<kbd>Esc</kbd>', 'Cancel an order you were aiming')}</table>
      <h3>Cards</h3><table>${r('<kbd>F1</kbd>–<kbd>F5</kbd>', 'Play the card in that place of your hand (the number on its corner tab). A card that needs a target waits for your click; tap or drag a card onto the map does the same')}${r('<kbd>Shift</kbd>+<kbd>F1</kbd>–<kbd>F5</kbd> · 🃏', 'Hold that card for your poker hand instead (or drag it onto the poker strip)')}
        ${r('<kbd>Shift</kbd>+<kbd>C</kbd>', 'Cash in your poker hand now (a pair or better)')}${r('<kbd>Shift</kbd>+<kbd>D</kbd>', 'Your cards: the deck, the poker hand, charms, what hands pay')}</table>
      <h3>Time and camera</h3><table>${r('<kbd>Space</kbd>', 'Pause and go (orders still work while paused)')}${r('<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> · drag with the right mouse button', 'Look around')}${r('Mouse wheel · <kbd>+</kbd> <kbd>-</kbd>', 'Zoom')}${r('<kbd>F</kbd>', 'Snap the camera back (and stop following)')}${r('<kbd>?</kbd>', 'This sheet')}</table>
      <div class="row" style="margin-top:10px"><span class="grow"></span><button class="btn go" data-close>Got it</button></div></div>`);
  }
  function select(id, add) {
    const sc = S.st.scene, u = Sc.byId(sc, id); if (!u || u.out || u.dead) return;
    const s = add ? new Set(R.sel) : new Set(); if (add && s.has(id)) s.delete(id); else s.add(id); R.sel = s; Snd.select(); disarm(); squadKey = ''; squad();
  }
  const selUnits = () => { const sc = S.st.scene; return [...R.sel].map(id => Sc.byId(sc, id)).filter(u => u && !u.out && !u.dead && !u.down); };
  // the action bar: what the selected outlaw can do
  const ARMS = { crack: 'Crack a safe', pick: 'Pick a lock', force: 'Force a door', talk: 'Talk', knock: 'Knock out', shoot: 'Shoot', patch: 'Patch up', blast: 'Blast (dynamite)', throw: 'Throw dynamite' };
  function acts() {
    const st = S.st, sc = st.scene, us = selUnits(), u = us[0];
    let h = '';
    if (!u) { $('#acts').innerHTML = ''; hint(sc.mode === 'heist' ? 'Select an outlaw: click them or press 1–5.' : 'Your riders gallop on their own. Select one to steer, halt or drop a bag.'); return; }
    const b = (id, label, key, cls) => `<button class="btn ${cls || 'dark'} ${S.armed === id ? 'armed' : ''}" data-a="${id}">${label}${key ? `<kbd>${key}</kbd>` : ''}</button>`;
    if (sc.mode === 'heist') {
      if (Sc.canPick(st, u)) h += b('pick', u.k === 'hands' ? '🗝️ Pick lock' : '🔩 Pick lock (slow)', 'Q'); else h += b('force', '🚪 Force door', 'Q');
      h += b('crack', u.k === 'hands' ? '🗝️ Crack' : '🔐 Crack (slow)', 'C');
      h += b('talk', u.k === 'talker' ? '🎩 Talk' : Sc.up(u, 'silver') ? '💬 Talk (85%)' : '💬 Talk (50%)', 'T') + b('knock', '👊 Knock out', 'K');
      const dn = Sc.dynN(st, u); if (dn) h += b('blast', `🧨 Blast (${dn})`, 'X') + b('throw', '🧨 Throw', 'Z');
      if (u.k === 'brains' && !sc.planUsed) h += b('plan', '🧠 Stick to the plan', 'P', 'go');
      h += b('ride', '🐎 Ride out', 'R');
    } else {
      h += b('halt', u.halt ? '▶ Ride on' : '✋ Halt and fight', 'G') + b('drop', `💰 Drop a bag (${u.bags})`, 'B');
      const dn = Sc.dynN(st, u); if (dn) h += b('throw', `🧨 Throw (${dn})`, 'Z');
    }
    const med = OT.gearN(S.st.crew.find(c => c.id === u.oid), 'medkit') + OT.gearN(S.st.crew.find(c => c.id === u.oid), 'bandages');
    h += b('shoot', '🎯 Shoot', 'E') + b('patch', u.k === 'doc' ? '🩺 Patch up' : `🩹 Help up${med ? ` / patch (${med})` : ''}`, 'V') + b('hold', u.hold ? '🔫 Fire at will' : '🤫 Hold fire', 'H') + b('stop', '✋ Stop', 'S');
    $('#acts').innerHTML = h;
    $('#acts').querySelectorAll('[data-a]').forEach(x => x.onclick = () => button(x.dataset.a));
    if (S.armed && /^card:/.test(S.armed)) return;
    hint(S.armed ? `${ARMS[S.armed] || S.armed}: click the target. Esc to cancel.` : us.length > 1 ? `${us.length} outlaws selected: right-click to move them together.` : `${esc(u.name)}: right-click (or click) the floor to move, or a thing to use it. ${C.ROLES[u.k].power}`);
  }
  function hint(t) { $('#hint').innerHTML = t; }
  function disarm() { S.armed = null; R && R.setArmed(null); }
  function button(id) {
    const st = S.st, us = selUnits(); if (!us.length) return; Snd.click();
    const ids = us.map(u => u.id);
    if (id === 'hold') { const on = !us[0].hold; Sc.order(st, { who: ids, t: 'hold', on }); toast(on ? 'Holding fire.' : 'Firing at will.'); squadKey = ''; return squad(); }
    if (id === 'stop') { Sc.order(st, { who: ids, t: 'stop' }); squadKey = ''; return squad(); }
    if (id === 'plan') { Sc.order(st, { who: us[0].id, t: 'plan' }); squadKey = ''; return squad(); }
    if (id === 'halt') { const on = !us[0].halt; Sc.order(st, { who: ids, t: 'halt', on }); squadKey = ''; return squad(); }
    if (id === 'drop') { if (!Sc.order(st, { who: us[0].id, t: 'drop' })) toast('No bags to drop.'); squadKey = ''; return squad(); }
    if (id === 'ride') { return rideOut(us); }
    S.armed = S.armed === id ? null : id; R.setArmed(S.armed); acts();
  }
  function rideOut(us) {
    const sc = S.st.scene, ex = []; for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (Sc.tile(sc, x, y) === 'E') ex.push([x, y]);
    for (const u of us) { const e = ex.slice().sort((a, b) => Math.hypot(a[0] - u.x, a[1] - u.y) - Math.hypot(b[0] - u.x, b[1] - u.y)).find(e => !sc.units.some(o => o !== u && !o.out && Sc.T(o.x) === e[0] && Sc.T(o.y) === e[1])) || ex[0]; Sc.order(S.st, { who: u.id, t: 'act', kind: 'ride', x: e[0], y: e[1] }); }
    toast('To the horses!'); squadKey = ''; squad();
  }
  // a click in the world: select, use an armed action, or the default action
  function worldClick(wx, wy, right, shift) {
    const st = S.st, sc = st.scene; if (!sc) return;
    const queue = !!(right && shift), Q = o => (queue ? Object.assign(o, { queue: true }) : o);
    const hit = R.unitAt(wx, wy);
    if (!right && !S.armed && hit && hit.side === 'gang' && !hit.out && !hit.dead) return select(hit.id, shift);
    const us = selUnits(); if (!us.length) { if (hit && hit.side === 'gang') select(hit.id, shift); return; }
    if (S.armed && /^card:/.test(S.armed)) { const cid = S.armed.slice(5); return playCardAt(cid, wx, wy, false); }
    if (S.armed) {
      const kind = S.armed; disarm();
      if (kind === 'shoot') { if (hit && Sc.hostile(hit) || (hit && hit.side === 'civ')) { Sc.order(st, Q({ who: us.map(u => u.id), t: 'shoot', tid: hit.id })); Snd.order(); } else toast('Click someone to shoot.'); return acts(); }
      if (kind === 'throw') { Sc.order(st, Q({ who: us[0].id, t: 'throw', x: Math.floor(wx), y: Math.floor(wy) })); Snd.order(); return acts(); }
      const o = Q({ who: us[0].id, t: 'act', kind, x: Math.floor(wx), y: Math.floor(wy), tid: hit ? hit.id : undefined });
      if (!Sc.canAct(st, sc, us[0], kind, o)) { toast(cantSay(kind)); return acts(); }
      if (!Sc.order(st, o)) { toast('Can\'t get there from here. A locked door in the way?'); return acts(); }
      Snd.order(); squadKey = ''; return squad();
    }
    // default action
    const moves = [];
    for (const u of us) {
      const a = Sc.contextAction(st, u.id, wx, wy); if (!a) continue;
      if (a.t === 'move') { moves.push(u.id); continue; }
      if (a.t === 'shoot') { Sc.order(st, Q({ who: us.map(x => x.id), t: 'shoot', tid: a.tid })); Snd.order(); squadKey = ''; return squad(); }
      if (!Sc.order(st, Q(Object.assign({ who: u.id }, a)))) { toast('Can\'t get there from here. A locked door in the way?'); return; }
      Snd.order(); if (queue) toast('Queued: after what they\'re doing now.'); squadKey = ''; return squad();
    }
    if (moves.length) { Sc.order(st, Q({ who: moves, t: 'move', x: wx, y: wy })); Snd.order(); if (queue) toast('Queued: a waypoint after what they\'re doing now.'); squadKey = ''; squad(); }
  }
  function cantSay(kind) { return { pick: 'Pick a locked door (Fast Hands, a Safecracker, or lockpicks).', crack: 'That one won\'t crack: a time lock or a key. Try dynamite (or the clerk).', force: 'Force a locked door.', talk: 'Talk to someone who hasn\'t raised the alarm.', knock: 'Knock out someone who isn\'t fighting.', patch: 'Patch up a wounded or downed friend (bandages for non-Docs).', blast: 'Blast a safe, strongbox, locked door or wall (needs dynamite).', force: 'Force a locked door (not an iron one).' }[kind] || 'Can\'t do that there.'; }
  function hoverAt(wx, wy, sx, sy, mouse) {
    const sc = S.st.scene; if (!sc) return;
    const hit = R.unitAt(wx, wy); R.setHover(hit ? hit.id : null);
    if (mouse) { clearTimeout(hoverAt.t); const key = hit ? hit.id : Math.floor(wx) + ',' + Math.floor(wy); if (key !== hoverAt.key) { hoverAt.key = key; if (!$('#tip').classList.contains('hidden') && !hoverAt.pinned) hideCard(); hoverAt.t = setTimeout(() => { const c = sceneCardAt(wx, wy); if (c) { hoverAt.pinned = false; showCard(c, sx, sy); drawIntents(); } }, 280); } }
    const u = selUnits()[0];
    if (hit && u && hit.side !== 'gang' && hit.st !== 'dead' && hit.st !== 'out') {
      const p = Sc.hitChance(sc, u, hit), d = Math.hypot(hit.x - u.x, hit.y - u.y), sees = Sc.seeLine(sc, u, hit);
      R.setHoverInfo({ x: hit.x, y: hit.y, text: `${hit.name}${hit.st === 'alert' ? '' : hit.st === 'talk' ? ' (distracted)' : ' (calm)'} · ${d > u.range || !sees ? 'out of sight/range' : p + '% to hit'}${Sc.coverOf(sc, hit, u) ? ' · in cover' : ''}`, color: hit.side === 'civ' ? '#cfe0ff' : '#ffd0a0' });
      return;
    }
    if (u) { const tx = Math.floor(wx), ty = Math.floor(wy), L = sc.loot.find(l => l.x === tx && l.y === ty), c = Sc.tile(sc, tx, ty);
      if (L) return R.setHoverInfo({ x: tx + 0.5, y: ty, text: L.open ? `${C.LOOT[L.c].name}: ${L.bags} bag${L.bags === 1 ? '' : 's'} (${money(L.val)} each)${L.burnt ? ', scorched' : ''}` : L.lock === 'dyn' ? 'Time-lock safe: only dynamite opens it' : L.lock === 'key' ? 'Strongbox with a key: sweet-talk the clerk, or blast it' : `${C.LOOT[L.c].name}: locked (${Math.round(100 * L.work / L.need)}% cracked)` });
      if (c === 'L') return R.setHoverInfo({ x: tx + 0.5, y: ty, text: Sc.isIron(sc, tx, ty) ? 'Iron door: only dynamite opens it' : Sc.canPick(S.st, u) ? 'Locked door: pick it (silent)' : 'Locked door: force it (loud)' });
      if (c === 'E' && sc.mode === 'heist') return R.setHoverInfo({ x: tx + 0.5, y: ty, text: 'Horses: ride out from here' });
    }
    R.setHoverInfo(null);
  }
  function bindScene() {
    const cv = $('#cv');
    const ptrs = new Map(); let down = null, pinch = null, box = null;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; down = null; return; }
      down = { x: e.clientX, y: e.clientY, b: e.button, moved: false, touch: e.pointerType !== 'mouse', shift: e.shiftKey };
      if (down.touch) { const d0 = down; d0.lp = setTimeout(() => { if (down !== d0 || d0.moved) return; d0.looked = true; const r = cv.getBoundingClientRect(), [wx, wy] = R.toWorld(d0.x - r.left, d0.y - r.top), c = sceneCardAt(wx, wy); if (c) { showCard(c, d0.x, d0.y); hoverAt.pinned = true; drawIntents(); Snd.click(); } }, 480); }
    });
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect();
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2; R.zoom(d / pinch.d, cx - r.left, cy - r.top); R.pan(cx - pinch.x, cy - pinch.y); pinch = { d, x: cx, y: cy }; return; }
      if (down) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!down.moved && Math.hypot(dx, dy) > 8) down.moved = true;
        if (down.moved) {
          if (down.b === 2 || down.b === 1 || down.touch) { S.followId = null; R.pan(e.movementX || dx - (down.lx || 0), e.movementY || dy - (down.ly || 0)); down.lx = dx; down.ly = dy; }
          else if (down.b === 0) box = { x0: down.x - r.left, y0: down.y - r.top, x1: e.clientX - r.left, y1: e.clientY - r.top };
        }
      }
      const [wx, wy] = R.toWorld(e.clientX - r.left, e.clientY - r.top); hoverAt(wx, wy, e.clientX, e.clientY, e.pointerType === 'mouse' && !down);
      if (down && down.moved) clearTimeout(down.lp);
    });
    const up = e => {
      ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
      if (!down) return; const r = cv.getBoundingClientRect(), d = down; down = null; clearTimeout(d.lp);
      if (d.looked) return;
      if (!d.moved && !$('#tip').classList.contains('hidden')) { hideCard(); hoverAt.pinned = false; drawIntents(); }
      if (box) { const [ax, ay] = R.toWorld(Math.min(box.x0, box.x1), Math.min(box.y0, box.y1)), [bx, by] = R.toWorld(Math.max(box.x0, box.x1), Math.max(box.y0, box.y1)); box = null;
        const ids = Sc.activeGang(S.st.scene).filter(u => u.x >= ax && u.x <= bx && u.y >= ay && u.y <= by).map(u => u.id); if (ids.length) { R.sel = new Set(ids); Snd.select(); squadKey = ''; squad(); } return; }
      if (d.moved) return;
      const [wx, wy] = R.toWorld(e.clientX - r.left, e.clientY - r.top);
      worldClick(wx, wy, d.b === 2, d.shift);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); down = null; pinch = null; box = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); R.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    window.addEventListener('resize', () => { if (R && S.st && S.st.scene) { R.resize(); R.fit(); } });
    window.addEventListener('keydown', e => {
      if (!S.st || !S.st.scene || $('#scene').classList.contains('hidden') || document.querySelector('.overlay') || e.target.tagName === 'INPUT') return;
      const k = e.key.toLowerCase(), sc = S.st.scene, g = Sc.gang(sc);
      if (k === ' ') { e.preventDefault(); setPaused(!S.paused); return; }
      const dig = /^Digit([1-9])$/.exec(e.code || '');
      if (dig) { const n = +dig[1]; e.preventDefault();
        if (n <= 5) { const u = g[n - 1]; if (!u) return; const now = performance.now(), twice = S.lastNum && S.lastNum.n === n && now - S.lastNum.t < 350 && !e.shiftKey; S.lastNum = { n, t: now }; if (twice) return follow(u.id); select(u.id, e.shiftKey); return; }
        if (e.shiftKey) { const ids = [...R.sel]; if (!ids.length) return toast('Select some riders first.'); S.groups[n] = ids; toast(`Group ${n}: ${ids.length} rider${ids.length > 1 ? 's' : ''}. Press ${n} to pick them again.`); return; }
        const gr = (S.groups[n] || []).filter(id => { const u = Sc.byId(sc, id); return u && !u.out && !u.dead; }); if (!gr.length) return toast(`No group ${n} yet: Shift+${n} saves the selection.`); R.sel = new Set(gr); Snd.select(); squadKey = ''; squad(); return; }
      if (k === '?' || (k === '/' && e.shiftKey)) { e.preventDefault(); keysSheet(); return; }
      // the cards: F1-F5 play the card in that place of the hand (Shift holds it for poker), Shift+C cashes the poker hand in, Shift+D shows the deck
      const fk = /^F([1-5])$/.exec(e.key || ''); if (fk) { e.preventDefault(); const c = sc.cards && sc.cards.hand[+fk[1] - 1]; if (!c) return toast(`No card in place ${fk[1]}.`); if (e.shiftKey) keepCard(c.id); else tapCard(c.id); return; }
      if (e.shiftKey && k === 'c') { e.preventDefault(); cashScene(); return; }
      if (e.shiftKey && k === 'd') { e.preventDefault(); setPaused(true); deckViewer('deck'); return; }
      if (k === '`' || (k === 'a' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); quickDo('all'); return; }
      if (k === 'tab') { e.preventDefault(); const live = Sc.activeGang(sc); if (!live.length) return; const cur = live.findIndex(u => R.sel.has(u.id)); const nx = live[((cur < 0 ? (e.shiftKey ? 0 : -1) : cur) + (e.shiftKey ? -1 : 1) + live.length) % live.length]; select(nx.id, false); return; }
      if (k === 'escape' && !$('#tip').classList.contains('hidden')) { hideCard(); drawIntents(); return; }
      if (k === 'escape') { if (S.armed) { disarm(); cardKey = ''; cardbar(); } else { R.sel = new Set(); squadKey = ''; } squad(); acts(); return; }
      const map = { c: 'crack', q: selUnits()[0] && Sc.canPick(S.st, selUnits()[0]) ? 'pick' : 'force', t: 'talk', k: 'knock', x: 'blast', z: 'throw', p: 'plan', r: 'ride', g: 'halt', b: 'drop', e: 'shoot', v: 'patch', h: 'hold' };
      if (k === 'f') { S.followId = null; R.fit(true); return; }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && !(k === 's' && e.shiftKey)) S.followId = null;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { const s = 40; const v = { w: [0, s], arrowup: [0, s], s: [0, -s], arrowdown: [0, -s], a: [s, 0], arrowleft: [s, 0], d: [-s, 0], arrowright: [-s, 0] }[k]; if (k === 's' && e.shiftKey) { button('stop'); return; } R.pan(v[0], v[1]); e.preventDefault(); return; }
      if (k === '+' || k === '=') return R.zoom(1.15); if (k === '-') return R.zoom(1 / 1.15);
      if (map[k]) { e.preventDefault(); button(map[k]); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && S.st && S.st.scene && !S.paused) setPaused(true); });
  }

  // =================== the game explains itself (brief 06, Dec 2, 2026) ===================
  // the tour, the 💡 advice line, hover and long-press cards with intents, checklists on blocked buttons, money flows
  // and "while you were away". The logic is in help.js (pure functions over the gang's view); this draws it.
  const Hp = window.OTHelp, hm = Hp.money;
  const solo = () => !!(S.st && !S.st.vs && !S.st.solomBot && !VSU());
  const gv = () => Hp.view(S.st);
  // a checklist pop-up next to the button that was tapped (a greyed-out button explains itself)
  function showChecklist(title, c, anchor) {
    const el = $('#chkPop'); clearTimeout(showChecklist.t);
    el.innerHTML = `<b>${esc(title)}</b>${c.items.map(i => `<span class="${i.ok ? 'ok' : i.warn ? 'warn' : 'no'}">${esc(i.text)}</span>`).join('')}`;
    el.classList.remove('hidden'); el.style.left = '50%'; el.style.top = ''; el.style.bottom = '';
    const r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null, h = el.offsetHeight, W = innerWidth;
    if (r && r.width) { const x = Math.max(8, Math.min(W - el.offsetWidth - 8, r.left + r.width / 2 - el.offsetWidth / 2)); el.style.left = x + 'px'; el.style.transform = 'none'; el.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + 'px'; }
    else { el.style.transform = 'translateX(-50%)'; el.style.bottom = '120px'; }
    showChecklist.t = setTimeout(() => el.classList.add('hidden'), 5200);
    Snd.click();
  }
  // a beat for every gain and loss: a toast with the numbers that stacks, and the journal keeps it
  S.journal = [];
  function flowToast(text, kind) {
    const box = $('#flows'), d = document.createElement('div'); d.className = 'flow ' + (kind || ''); d.textContent = text; box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => d.classList.add('fade'), 4200); setTimeout(() => d.remove(), 4800);
    S.journal.push(text); if (S.journal.length > 30) S.journal.shift();
  }
  // the stash counter ticks from the old number to the new one
  function tickStash() {
    const el = $('#stashNum'); if (!el || !S.st) return; const to = S.st.cash, from = S.shownCash == null ? to : S.shownCash; S.shownCash = to;
    if (from === to) { el.textContent = hm(to); return; }
    el.parentNode.classList.add('bump'); const t0 = performance.now(), dur = 900;
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur); el.textContent = hm(from + (to - from) * k); if (k < 1) setTimeout(step, 40); else setTimeout(() => el.parentNode && el.parentNode.classList.remove('bump'), 400); };
    step();
  }
  // after every screen: the money that moved, "while you were away", the advice line, the tour
  function explainShow() {
    const st = S.st; if (!st) return;
    tickStash();
    if (st.phase === 'town' && st.town && st.town.gross && S.fenceSeen !== st.town) { S.fenceSeen = st.town; for (const f of Hp.fenceFlow(gv())) flowToast(f.text, f.amount < 0 ? 'out' : 'in'); }
    if (st.phase === 'plan' && S.awayAt !== st.plan.node) { const L = Hp.away(S.awaySnap, gv()); S.awayAt = st.plan.node; S.awaySnap = Hp.snap(gv()); if (L.length) { const a = document.createElement('div'); a.id = 'away'; a.className = 'paper sheet'; a.innerHTML = `<b>Since your last town</b>${L.map(l => `<p>${esc(l)}</p>`).join('')}`; $('#view .panel').prepend(a); } }
    if (!S.awaySnap) S.awaySnap = Hp.snap(gv());
    if (st.phase === 'travel') bindNodeCards();
    renderCoach(); tourSync();
  }
  // ---------- the 💡 advice line ----------
  const coachOn = () => store.get('ot:coach', true) !== false;
  function renderCoach() {
    const inScene = !!(S.st && S.st.scene), box = inScene ? $('#coachLineS') : $('#coachLine'), other = inScene ? $('#coachLine') : $('#coachLineS');
    other.classList.add('hidden');
    if (!coachOn() || !solo() || S.st.phase === 'over' || S.st.event) { box.classList.add('hidden'); return; }
    const a = Hp.advice(gv())[0]; if (!a) { box.classList.add('hidden'); return; }
    const key = a.k + '|' + a.text; box.dataset.k = a.k;
    if (box.dataset.key !== key || box.classList.contains('hidden')) {
      box.dataset.key = key;
      box.innerHTML = `<button class="go2" title="Show me">💡 <span>${esc(a.text)}</span></button><button class="x" aria-label="Turn the advice line off" title="Turn the advice line off">✕</button>`;
      box.querySelector('.go2').onclick = () => adviceGo(a);
      box.querySelector('.x').onclick = () => { store.set('ot:coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
    }
    box.classList.remove('hidden');
  }
  // tap the advice: light up what it talks about, or fly the camera there
  function adviceGo(a) {
    Snd.click();
    if (a.uid && R && S.st.scene) { const u = Sc.byId(S.st.scene, a.uid); if (u) { R.centerOn(u); showCard(Hp.unitCard(gv(), u.id)); } return; }
    if (a.x != null && R && S.st.scene) { R.centerOn({ x: a.x + 0.5, y: a.y + 0.5 }); const c = Hp.lootCard(gv(), a.x, a.y); if (c) showCard(c); return; }
    const e = a.target && [...document.querySelectorAll(a.target)].find(x => x.getBoundingClientRect().width > 0);
    if (e) { try { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) { /* old browsers */ } e.classList.add('adviceHi'); setTimeout(() => e.classList.remove('adviceHi'), 2400); }
  }
  // ---------- cards: hover (mouse) or long-press (touch) anything for what it is, its numbers and what it will do ----------
  function showCard(c, x, y) {
    const el = $('#tip'); if (!c) return hideCard();
    el.innerHTML = `<b>${esc(c.title)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}${c.lines.map(l => `<p>${esc(l)}</p>`).join('')}${c.intent ? `<p class="intent">Next: ${esc(c.intent)}</p>` : ''}`;
    el.classList.remove('hidden'); el.dataset.title = c.title;
    const W = innerWidth, H = innerHeight, w = el.offsetWidth, h = el.offsetHeight;
    if (x == null) { el.style.left = Math.max(8, (W - w) / 2) + 'px'; el.style.top = Math.max(60, H * 0.22) + 'px'; return; }
    el.style.left = Math.max(8, Math.min(W - w - 8, x + 16)) + 'px'; el.style.top = Math.max(8, Math.min(H - h - 8, y - h - 12 > 8 ? y - h - 12 : y + 20)) + 'px';
  }
  function hideCard() { $('#tip').classList.add('hidden'); S.cardUid = null; }
  // what is under a world point in a scene: a unit, a safe or strongbox, a door, the horses
  function sceneCardAt(wx, wy) {
    const sc = S.st.scene, hit = R.unitAt(wx, wy), v = gv(); S.cardUid = null;
    if (hit) { S.cardUid = hit.id; return Hp.unitCard(v, hit.id); }
    const tx = Math.floor(wx), ty = Math.floor(wy), L = Hp.lootCard(v, tx, ty); if (L) return L;
    const c = Sc.tile(sc, tx, ty);
    if (c === 'L') return { title: Sc.isIron(sc, tx, ty) ? 'Iron door' : 'Locked door', sub: 'a door', lines: [Sc.isIron(sc, tx, ty) ? 'Only dynamite opens it.' : 'Pick it (Q) silently with Fast Hands or lockpicks, or force it (loud: guards come to look).'] };
    if (c === 'E' && sc.mode === 'heist') return { title: 'The horses', sub: 'your way out', lines: ['Ride out (R) from here with what you carry.', 'Out within 14 s of the alarm and the posse starts late.'] };
    if (c === 'h') return { title: 'A hiding spot', sub: 'a nook or closet', lines: ['Whoever is in it is seen only from right up close.'] };
    if (c === ',') return { title: 'Off-limits floor', sub: 'behind the counter, the back rooms', lines: ['Being seen here raises suspicion fast.'] };
    return null;
  }
  // the map: hover a place (mouse) or long-press it (touch) for its card; a lit place still rides on a tap
  function bindNodeCards() {
    document.querySelectorAll('.mapsvg .node').forEach(g => {
      const id = +g.dataset.node, card = () => Hp.nodeCard(gv(), id);
      g.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { const r = g.getBoundingClientRect(); showCard(card(), r.right, r.top + r.height / 2); } });
      g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideCard(); });
      let press = null;
      g.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; clearTimeout(press); press = setTimeout(() => { g.dataset.longed = '1'; const r = g.getBoundingClientRect(); showCard(card(), r.left, r.top); }, 480); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => g.addEventListener(k, () => clearTimeout(press)));
      g.addEventListener('click', e => { if (g.dataset.longed) { delete g.dataset.longed; e.stopImmediatePropagation(); e.preventDefault(); return; } if (!g.classList.contains('next')) { const r = g.getBoundingClientRect(); showCard(card(), r.left, r.top); } }, true);
    });
    const line = $('#frontLine');
    if (line) { const F = Hp.frontStatus(gv()); line.className = 'frontLine ' + F.level; line.textContent = `Next Marshal turn: each ride moves ${OT.pr(S.st.marshal, 'his', 'her')} front +${F.step.toFixed(2)} (now ${Math.max(0, F.gap).toFixed(1)} days behind).`; }
  }
  // intents on the board: when paused, an arrow for every lawman and what he will do; else for the one on the card
  function drawIntents() {
    if (!R || !R.setIntents || !S.st.scene) return;
    const v = gv(), all = Hp.intents(v).filter(i => i.to);
    R.setIntents(S.paused ? all : all.filter(i => i.id === S.cardUid));
  }
  // ---------- the guided first run: coach cards on the real screens, following the player from screen to screen ----------
  const scrOf = st => !st ? null : st.phase === 'travel' ? 'map' : ['plan', 'heist', 'chase', 'hideout', 'town'].includes(st.phase) ? st.phase : null;
  const onScr = (step, s) => !!s && (Array.isArray(step.screen) ? step.screen.includes(s) : step.screen === s);
  const busy = () => !$('#ev').classList.contains('hidden') || !$('#spoils').classList.contains('hidden') || !!document.querySelector('.overlay') || !$('#title').classList.contains('hidden');
  function tourSync() {
    const st = S.st, T = Hp.TOUR, s = scrOf(st);
    if (!S.tour) { const saved = store.get('ot:tour', 0); if (saved === 'done' || !solo() || !s) return hideCoach(); S.tour = { i: Math.max(0, Math.min(T.length - 1, +saved || 0)) }; S.tour.at = st.at; }
    const t = S.tour;
    // the "Try it now" step moves on when you ride
    if (T[t.i].wait === 'ride' && st && t.at != null && st.at !== t.at) { t.i++; store.set('ot:tour', t.i); if (!onScr(T[t.i], s)) toast(`Nice riding. More of the tour at ${Hp.SCREEN_NAME[[].concat(T[t.i].screen)[0]]}.`); }
    if (st) t.at = st.at;
    // the player moved on ahead of the tour: follow them
    if (!onScr(T[t.i], s)) { const j = T.findIndex((x, k) => k > t.i && onScr(x, s)); if (j > 0) { t.i = j; store.set('ot:tour', j); } }
    if (!onScr(T[t.i], s) || busy() || !solo()) return hideCoach(true);
    renderTour();
  }
  // the top bar and the crew cards are drawn again many times a second: put the step's glow back on its target
  function reHi() { const step = Hp.TOUR[S.tour.i]; if (!step.target || document.querySelector('.coachHi')) return; const e = [...document.querySelectorAll(step.target)].find(x => x.getBoundingClientRect().width > 0); if (e) e.classList.add('coachHi'); }
  function hideCoach(keep) { const c = $('#coach'); c.classList.add('hidden'); $('#view').style.removeProperty('--coachPad'); document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi')); if (!keep) c.innerHTML = ''; }
  function startTour() { if (!S.st) { store.set('ot:tour', 0); toast('The tour starts when you ride out.'); return; } const s = scrOf(S.st), j = Hp.TOUR.findIndex(x => onScr(x, s)); S.tour = { i: Math.max(0, j), at: S.st.at }; store.set('ot:tour', S.tour.i); tourSync(); }
  function endTour(msg) { S.tour = null; store.set('ot:tour', 'done'); hideCoach(); if (msg) toast(msg); }
  function renderTour() {
    const T = Hp.TOUR, t = S.tour, step = T[t.i], box = $('#coach'), s = scrOf(S.st);
    if (box.dataset.step !== step.id || box.classList.contains('hidden') || !box.innerHTML) {
      const back = t.i > 0 && onScr(T[t.i - 1], s);
      box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text}</p><div class="cb"><em>${t.i + 1}/${T.length}</em><button class="sk" data-skip>Skip tour</button><span class="dots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small dark" data-back${back ? '' : ' disabled'} aria-label="Back">◂</button><button class="btn small go" data-next>${t.i === T.length - 1 ? 'Done ✓' : 'Next ▸'}</button></div>`;
      box.dataset.step = step.id; box.classList.remove('hidden');
      box.querySelector('[data-skip]').onclick = () => endTour('Tour skipped. Replay it from the ☰ menu or How to play.');
      box.querySelector('[data-back]').onclick = () => { if (t.i > 0 && onScr(T[t.i - 1], scrOf(S.st))) { t.i--; store.set('ot:tour', t.i); renderTour(); } };
      box.querySelector('[data-next]').onclick = () => {
        if (t.i >= T.length - 1) return endTour('Tour done. The 💡 line keeps suggesting moves.');
        t.i++; store.set('ot:tour', t.i);
        if (!onScr(T[t.i], scrOf(S.st))) { hideCoach(true); toast(`More of the tour at ${Hp.SCREEN_NAME[[].concat(T[t.i].screen)[0]]}.`); return; }
        renderTour();
      };
      // a heist step pauses the action the first time it shows, so there is time to read
      if (S.st.scene && t.paused !== t.i) { t.paused = t.i; if (!S.paused) setPaused(true); }
    }
    tourHi();
  }
  // light the step's target, and keep the card off it (top or bottom, whichever doesn't cover it)
  function tourHi() {
    const t = S.tour; if (!t) return; const step = Hp.TOUR[t.i], box = $('#coach');
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const e = step.target && [...document.querySelectorAll(step.target)].find(x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    if (e && step.all) document.querySelectorAll(step.target).forEach(x => x.classList.add('coachHi'));
    const fresh = t.shown !== t.i;
    if (e) { e.classList.add('coachHi'); if (fresh && e.closest('#view')) { try { e.scrollIntoView({ block: 'center' }); } catch (err) { /* old browsers */ } } }
    t.shown = t.i;
    const inScene = !!S.st.scene, topY = inScene ? (($('#sTop').getBoundingClientRect().bottom || 50) + 4) : (($('#hud').getBoundingClientRect().bottom || 60) + 4);
    const botY = inScene ? (innerHeight - ($('#sBottom').getBoundingClientRect().top || innerHeight) + 6) : 8;
    const place = where => { if (where === 'top') { box.style.top = topY + 'px'; box.style.bottom = 'auto'; } else { box.style.bottom = botY + 'px'; box.style.top = 'auto'; } };
    place(inScene ? 'top' : 'bottom');
    if (!inScene) $('#view').style.setProperty('--coachPad', (box.offsetHeight + 24) + 'px'); // room to scroll anything above the card
    const covers = () => { const a = e.getBoundingClientRect(), b = box.getBoundingClientRect(); return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom); };
    if (e && covers() && !inScene && fresh && e.closest('#view')) { // scroll the page so the target sits just above the card
      const a = e.getBoundingClientRect(), b = box.getBoundingClientRect(); if (a.height < b.top - topY - 8) $('#view').scrollTop += a.bottom - (b.top - 8);
    }
    if (e && covers()) place(inScene ? 'bottom' : 'top');
    box.dataset.place = box.style.top !== 'auto' ? 'top' : 'bottom';
  }
  window.addEventListener('resize', () => { if (S.tour && !$('#coach').classList.contains('hidden')) tourHi(); });

  // ---------- start ----------
  const cont = Saves.mountContinue($('#setup'), { local: s => resume(s.payload), room: code => window.OTVsUI && window.OTVsUI.rejoin(code) });
  $('#startBtn').onclick = () => { const v = $('#seed').value.trim(), seed = v ? (parseInt(v, 10) || v.split('').reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) : undefined;
    if (S.mode === 'marshal') return window.OTVsUI.startSolo({ mchar: S.mchar, seed });
    startRun(S.gang, seed, S.char); };
  $('#helpBtn').onclick = help; $('#colBtn').onclick = () => { Snd.click(); collection(); };
  $('#modeSolo').onclick = () => { Snd.click(); setMode('solo'); }; $('#modeMarsh').onclick = () => { Snd.click(); setMode('marshal'); }; $('#modeVs').onclick = () => { Snd.click(); setMode('vs'); };
  title();
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resume(Saves.loadLocal().payload), 0);

  // test hooks
  window.__ot = { Hp, startTour, endTour, tourSync, renderCoach, showCard, hideCard, sceneCardAt, showChecklist, flowToast, drawIntents, setMode, collection, unlocked, checkRun, charFaces, lawPf, keysSheet, Col, S, OT, Sc, Bots, C, get R() { return R; }, startRun, act, show, setPaused, worldClick, select, button, save, toast, overlay, help, notebook, title, stopLoop, newsHTML, crewHTML, pf, money, kindList,
    bot: style => { const a = Bots.botAct(S.st, style || 'smart'); if (a.t === 'step') return a; return act(a); },
    // let the gang bot play on, synchronously, until the phase changes (or maxTicks pass in a scene)
    ff: (maxTicks, style) => { const st = S.st, ph = st.phase; let n = 0; while (st.phase === ph && n < (maxTicks || 1e6)) { const a = Bots.botAct(st, style || 'smart'); OT.apply(st, a); n += a.t === 'step' ? 10 : 1; } save(); if (st.phase !== ph) show(); return st.phase; } };
})();
