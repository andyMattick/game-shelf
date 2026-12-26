/* CryoNation: the screen. Your 6x6 grid is the main screen: buildings sit on their tiles with their crews, and pay
 * out on the tile every round. Around it: HALCYON (the ship's AI) and its voice, your four tracks and AI meter, the
 * tech tree and research, the Czars, the shared pot, the seesaw (HALCYON's end to our own), the Volcano and the colour tally, and the law in force. Below: your
 * crew and the three rival leaders' grids (bots, or people online), small but readable. Missions run on the shared planet map (map.js).
 * The screen only reads the state and sends actions through CG.apply; bots take their steps one beat at a time, and
 * st.ev is played back as beats (numbers ticking up, dice, strikes, the AI's lines). */
(function (G) {
  'use strict';
  const CG = G.CG, X = G.CG_DATA, B = X.buildings, TR = X.TR, CM = G.ColonyMap, Snd = G.CGSound, GS = G.GameSave;
  const N = X.game.grid, SEATS = CG.SEATS;
  const $ = id => document.getElementById(id);
  // the seesaw: 0 HALCYON's end, 12 our own end; shown as how far it leans and to whom
  const moodLabel = d => { const v = d - X.doubt.max / 2; return v > 0 ? 'our way +' + v : v < 0 ? 'AI +' + (-v) : 'level'; };
  // numbers are off until you ask: nu(n) shows only with numbers on, wo(w) (words or a picture) only with them off
  const nu = h => `<span class="nu">${h}</span>`, wo = h => `<span class="wo">${h}</span>`;
  const pushW = n => n > 0 ? '⚑+' + n : '◉+' + (-n); // a push toward our own way (+) or HALCYON (−)
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const qs = new URLSearchParams(location.search);
  const TEST = qs.get('test') === '1';
  const now = () => performance.now() / 1000;
  const onShelf = /\/games\//.test(location.pathname);
  const LINE_COL = { o2: '#8fd0ff', energy: '#f5d061', food: '#9fd88f', metal: '#c4cad2', waste: '#d9a273', science: '#c9a8f0' };
  const RES4 = ['o2', 'food', 'energy', 'metal'];
  const U = G.__cg = { notes: [], st: null, ended: false, mq: [], modal: null, beats: [], beatUntil: 0, speed: 1, plan: {}, planKey: null, selC: null, bsel: null, rot: 0, hover: null, tap: null,
    why: null, whys: [], was: null, tab: 'do', map: false, botAt: 0, aiN: 0, disp: {}, pbSel: null, out: {}, dice: [], trk: {}, needRender: false };
  // U.st is the game as this seat sees it: where everybody chooses at the same time, its step is this seat's own choice,
  // whoever the rules would ask first. U.raw() is the game itself: what is saved, sent and played on
  let RAW = null, VIEW = null, VAT = null;
  Object.defineProperty(U, 'st', { enumerable: true, configurable: true, set: v => { RAW = v; VIEW = null; }, get: () => {
    if (!RAW || !RAW.step || RAW.over) return RAW;
    // watching: the seat looked at has no choice here (its step is left out), and _watch hides what only that leader knows
    if (U.net && U.net.watch) { const s = U.net.seat, at = 'w' + s; if (!VIEW || VAT !== at || VIEW._raw !== RAW.step) { VIEW = Object.assign({}, RAW, { _raw: RAW.step, _watch: 1, step: CG.stepFor(RAW, s) || RAW.step.who === s ? null : RAW.step }); VAT = at; } return VIEW; }
    const s = U.net ? U.net.seat : RAW.player; if (RAW.step.who === s) return RAW;
    const at = s + '|' + RAW.todo.length + '|' + RAW.todo[0] + '|' + RAW.log.length;
    if (!VIEW || VAT !== at || VIEW._raw !== RAW.step) { const x = CG.stepFor(RAW, s); VIEW = x ? Object.assign({}, RAW, { step: x, _raw: RAW.step }) : Object.assign({}, RAW, { _raw: RAW.step }); VAT = at; }
    return VIEW.step === RAW.step ? RAW : VIEW;
  } });
  U.raw = () => RAW;
  try { const sp = +localStorage.getItem('cg:speed'); U.speed = [1, 2, 4].indexOf(sp) >= 0 ? sp : 1; U.fastBots = localStorage.getItem('cg:fast') === 'on'; } catch (e) { /* storage blocked */ }
  const pace = () => U.speed * (U.fastBots ? 2.5 : 1); // Fast bots shortens every beat of the rivals' turns
  if (TEST) U.speed = 4;
  // your seat: online, this screen's own seat; one person, the player's seat as always
  const me = () => U.net ? U.net.seat : U.st.player;
  U.me = () => U.st ? me() : null;
  // the seat called "you": none for somebody who watches
  const watching = () => !!(U.net && U.net.watch), you = () => watching() ? null : me();
  const P = s => U.st.P[s];
  // a person at another screen has no bot leader: their card reads as a person, in their seat's colour
  const PERSON = { s0: '#7fd1c7', s1: '#d39be0', s2: '#e6b35c', s3: '#9fb8f0' };
  const lead = s => P(s).lead ? X.leaders[P(s).lead] : { name: P(s).name, title: 'a person', blurb: 'Another person, playing from their own screen.', lean: CG.leanOf(U.st, s) || 'zenith', person: 1 };
  const seatCol = s => s === you() ? '#e0bd6a' : P(s).lead ? X.tracks[lead(s).lean].color : PERSON[s];
  const nm = s => s === you() ? 'You' : P(s).name;
  const poss = s => s === you() ? 'your' : P(s).name + '\'s';
  const nmL = s => s === you() ? 'you' : P(s).name;
  const phone = () => G.innerWidth <= 760;
  // a computer screen grows with the window: 1280x800 is the base, never smaller, at most twice as big
  function fitZoom() {
    const z = phone() ? 1 : Math.floor(Math.max(1, Math.min(2, G.innerWidth / 1280, G.innerHeight / 800)) * 100) / 100, b = document.body.classList;
    U.z = z; document.documentElement.style.setProperty('--z', z); b.toggle('ew', G.innerWidth / z <= 1560); b.toggle('eh', G.innerHeight / z <= 860);
  }
  // points if the game ended now: what the colours you control would pay, plus your own goal (a rival's goal is hidden)
  const proj = s => { const C = CG.control(U.st, me()); return X.JOBS.reduce((a, j) => a + (C.pay[s][j] || 0), 0) + (s === you() ? CG.goalProgress(U.st, s).pts : 0); };
  const trI = k => `<b style="color:${X.tracks[k].color}">${X.tracks[k].icon} ${X.tracks[k].name}</b>`;
  const resI = (k, n) => `<span style="color:${X.res[k].color}">${n == null ? '' : n + ' '}${X.res[k].icon}</span>`;
  const costTxt = c => Object.keys(c || {}).filter(k => c[k]).map(k => `${c[k]} ${X.res[k].short}`).join(', ') || 'nothing';
  const rewTxt = c => Object.keys(c || {}).filter(k => c[k]).map(k => `+${c[k]} ${X.res[k].short}`).join(', ');
  const zoneName = z => CG.ZNAME[z];
  const cdef = id => B[id];

  // ---------- chips: what a choice does, as icons and numbers (CG.chips works them out from the rules) ----------
  const shortNm = s => s === you() ? 'You' : P(s).name.split(' ').pop();
  const pct = p => Math.round(p * 100) + '%';
  function chipH(c) {
    const s0 = me(), up = c.n > 0, cls = (u, x) => `chip ${u ? 'up' : 'dn'}${x ? ' ' + x : ''}`;
    const who = c.s && c.s !== s0 ? shortNm(c.s) : '';
    switch (c.t) {
      case 'tr': if (!c.n) return ''; return `<i class="${cls(up, (c.ok ? 'ifok' : '') + (!who && up ? ' mine' : ''))}" style="--k:${X.tracks[c.k].color}" title="${who ? esc(P(c.s).name) + ': ' : ''}${sgn(c.n)} ${X.tracks[c.k].name}${c.per ? ', 1 for each of your people who go, up to ' + c.n : ''}${c.ok ? ' if it succeeds' : ''}">${who}${X.tracks[c.k].icon}${sgn(c.n)}</i>`;
      case 'res': if (!c.n) return ''; return `<i class="${cls(up, (c.pot ? 'pot' : !who && up ? 'mine' : '') + (c.ok ? ' ifok' : ''))}" title="${who ? esc(P(c.s).name) + ': ' : ''}${sgn(c.n)} ${esc(RESW[c.k] || c.k)}${c.per ? ` for every ${c.per} of your people who go, into your stash first` : c.pot ? ' (shared pot)' : who ? '' : ' (your stash)'}${c.ok ? ' if it succeeds' : ''}">${who}${nu(resIco(c.k) + sgn(c.n))}${wo(heapH(resIco(c.k), c.n))}</i>`;
      case 'out': return `<i class="chip up pot" title="makes ${c.n} ${esc(RESW[c.k] || c.k)} a round">${resIco(c.k)}+${c.n}</i>`;
      case 'upk': return `<i class="chip dn pot" title="upkeep: ${c.n} energy a round when staffed">ϟ−${c.n}</i>`;
      case 'meter': if (!c.n || (c.s && c.s !== s0)) return ''; return `<i class="${cls(up, 'ai')}" title="the AI's view of you ${sgn(c.n)}">AI${sgn(c.n)}</i>`;
      case 'doubt': if (!c.n) return ''; return `<i class="chip mood ${c.n > 0 ? 'pl' : 'ai'}" title="pushes the seesaw ${Math.abs(c.n)} toward ${c.n > 0 ? 'our own way' : 'HALCYON'} (it never scores: it sets how HALCYON answers at round end)">${pushW(c.n)}</i>`;
      case 'push': return c.k ? `<i class="chip mood push ${c.k === 'ai' ? 'ai' : 'pl'}" title="when played, pushes the seesaw 1 toward ${c.k === 'ai' ? 'HALCYON' : 'our own way'}">${c.k === 'ai' ? '◉ AI' : '⚑ Our way'}${phone() ? '' : ' push'}</i>` : '';
      case 'fx': return `<i class="chip fx ${/more (danger|Aether)/.test(c.text) ? 'dn' : 'up'}" title="${c.before ? 'for everyone there, before the roll' : 'if it succeeds: whoever sent the most people gets it'}">${esc(c.text)}</i>`;
      case 'goal': return c.n ? `<i class="chip up goal" title="your secret goal: ${esc(c.what)}">🎯+${c.n}</i>` : '';
      case 'rel': if (!c.n || c.to !== s0 && c.from !== s0) return ''; { const o = c.to === s0 ? c.from : c.to; return `<i class="${cls(up, 'rel')}" title="${c.to === s0 ? esc(P(o).name) + (up ? ' likes you more' : ' holds a grudge against you') : 'you think ' + (up ? 'better' : 'worse') + ' of ' + esc(P(o).name)} (${sgn(c.n)}): it tips tied seats and votes">${up ? '♥' : '☠'}${shortNm(o)}${sgn(c.n)}</i>`; }
      case 'odds': return `<i class="chip odds ${c.p >= 0.7 ? 'up' : c.p >= 0.4 ? 'mid' : 'dn'}" title="chance it succeeds: ${pct(c.p)} (dice + bonuses against ${c.need})">⚄${pct(c.p)}</i>`;
      case 'seat': return `<i class="chip seat ${up ? 'up' : 'dn'}" title="${up ? 'this makes ' + (c.s === s0 ? 'you' : esc(P(c.s).name)) : (c.s === s0 ? 'you lose' : esc(P(c.s).name) + ' loses')} ${esc(X.czars[c.cz].name)} next round">${X.czars[c.cz].icon}${up ? '+' : '−'}${esc(X.czars[c.cz].name.replace('AI Systems ', '').replace(' Czar', ''))}</i>`;
      case 'hurt': return `<i class="chip dn" title="${c.n} ${who ? 'of ' + esc(P(c.s).name) + '\'s' : 'of your'} people hurt">${who}✚${c.n}</i>`;
      case 'dark': return `<i class="chip dn" title="${c.n} building${c.n > 1 ? 's' : ''} dark">${who}◼${c.n}</i>`;
      case 'land': return `<i class="chip ${c.n > 0 ? 'up' + (who ? '' : ' mine') : 'dn'}" title="${c.n} plots of land">${who}⊞${sgn(c.n)}</i>`;
      case 'crew': return `<i class="chip up" title="new colonists">${who}☺+${c.n}</i>`;
      case 'research': { const R = X.research[c.k]; return `<i class="chip up res" style="--k:${R.color}" title="each Scientist who goes brings home ${esc(R.full)}">⚛${R.icon}</i>`; }
      case 'awarder': return `<i class="chip info" title="${esc(P(c.s).name)} (${esc(X.czars[c.cz].name)}) ${c.metal ? 'says yes or no' : ''}">⚖${shortNm(c.s)}</i>`;
      case 'risk': return `<i class="chip dn" title="danger ${c.n}: a d6 at or under it hurts someone">⚠${nu(c.n)}</i>`;
      case 'aeth': return c.n ? `<i class="chip dn aeth" title="+${c.n} Aether on your grid">Æ+${c.n}</i>` : '';
      case 'clean': return c.n ? `<i class="chip up aeth mine" title="clears ${c.n} Aether">Æ−${c.n}</i>` : '';
      case 'spec': return `<i class="chip spec" title="${X.specs[c.k].name}">${X.specs[c.k].icon}</i>`;
      case 'skill': return `<i class="chip pips" title="skill ${c.n}">${'●'.repeat(c.n)}${'○'.repeat(Math.max(0, 3 - c.n))}</i>`;
      case 'mood': return `<i class="chip ${c.n > 0 ? 'up' : 'dn'} mood" title="${c.clash ? 'two zealots from opposite sides' : c.n > 0 ? 'they get along' : 'they argue'}">${c.clash ? '🔒⚡' : c.n >= 0 ? '☺' : '⚡'}${sgn(c.n)}</i>`;
      case 'bel': return `<i class="chip loy" style="--k:${X.tracks[c.k].color}" title="${esc((U.st.col[c.cid] || {}).name || '')} ${c.from !== c.to ? 'changes sides to' : 'leans more to'} ${X.tracks[c.k].name}">${c.from !== c.to ? '⇄' : '↗'}${X.tracks[c.k].icon}</i>`;
      case 'loy': return `<i class="chip loy" style="--k:${X.tracks[c.k].color}" title="${c.sure ? 'loyal to ' : 'seems loyal to '}${X.tracks[c.k].name}${c.sure ? '' : ' (a guess: 1 in 6 is wrong)'}">${X.tracks[c.k].icon}${c.sure ? '' : '?'}</i>`;
      case 'law': return `<i class="chip info" title="binds everyone until the next election">⚖</i>`;
      case 'ai': return `<i class="chip dn" title="the AI's mission: ${c.n} harder">◉+${c.n}</i>`;
      case 'tower': return `<i class="chip tw" style="--k:${X.jobs[c.k].color}" title="drops a ${esc(X.jobs[c.k].name)} cube in the Volcano">▲${X.jobs[c.k].icon}</i>`;
      case 'find': return '<i class="chip up mine" title="may find something">a find?</i>';
      case 'info': return c.locked ? '<i class="chip dn" title="you need standing on its track to join">🔒</i>' : `<i class="chip info" title="${c.n ? 'held back a round' : 'nothing changes now'}">${c.n ? '⏸' : '='}</i>`;
    }
    return '';
  }
  function chipsH(list, lead) {
    const h = (list || []).map(chipH).join('');
    return `<span class="chips">${lead || ''}${h || '<i class="chip info" title="nothing changes now">=</i>'}</span>`;
  }
  // ---------- the game explains itself: plain sentences, and a Why? on anything it says (tell.js) ----------
  const Tl = CG.tell, whyB = (w, cls) => w ? `<button class="whyb${cls ? ' ' + cls : ''}" data-a="why" data-t="${w[0]}"${w[1] != null ? ` data-v="${w[1]}"` : ''}>Why?</button>` : '';
  const tellL = l => `<span class="tl${l.good ? ' good' : l.bad ? ' bad' : ''}">${l.c ? `<i class="ti">${l.c}</i>` : ''}<span>${esc(l.t)}</span></span>`;
  // a choice: its name and what it does, in sentences; Why? sits beside it and lists each line with its own Why?
  function tellOpt(btnHtml, lines) {
    const ls = lines.filter(l => l && l.t), k = U.whys.push(ls) - 1;
    return `<div class="topt">${btnHtml}${ls.some(l => l.why) ? `<button class="whyb side" data-a="whys" data-k="${k}">Why?</button>` : ''}</div>`;
  }
  // chips as sentences: the chip's own picture, then what it means
  function chipLines(list) {
    const out = [], rest = [], zl = (list || []).filter(c => c.z && c.n && (!c.s || c.s === me()));
    if (zl.length) out.push({ h: '<i class="chip info">🔒</i>', good: 0, t: `Zealots: ${zl.map(c => X.tracks[c.k].icon + sgn(c.n)).join(' ')}`, why: ['judge'] });
    for (const c of list || []) { if (zl.indexOf(c) >= 0) continue; const x = Tl.chip(U.st, me(), c), h = x && c.t === 'rel' && phone() ? `<i class="chip ${c.n > 0 ? 'up' : 'dn'}">${c.n > 0 ? '♥' : '☠'}</i>` : chipH(c); if (x) out.push(Object.assign({ h, good: 0 }, x)); else if (h) rest.push(h); }
    return { out, rest };
  }
  const chipTell = L => `${L.out.map(l => `<span class="tl">${l.h}<span>${esc(l.t)}</span></span>`).join('')}${L.rest.length ? `<span class="chips">${L.rest.join('')}</span>` : ''}${!L.out.length && !L.rest.length ? '<span class="tl"><i class="chip info">=</i><span>Nothing changes</span></span>' : ''}`;
  // the sheet a Why? opens: one small answer, and Why? again, down to how you win
  function whyDraw() {
    const w = U.why, el = $('why'); if (!w) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    if (w.math) el.innerHTML = w.math;
    else if (w.lines) el.innerHTML = `<div class="whybox"><b class="wh">What this does</b>${w.lines.map(l => `<div class="wrow${l.good ? ' good' : l.bad ? ' bad' : ''}"><span>${esc(l.t)}</span>${whyB(l.why)}</div>`).join('')}<div class="wb"><button class="btn sm go" data-a="whyx">OK</button></div></div>`;
    else { const more = w.n < w.chain.length; el.innerHTML = `<div class="whybox">${w.chain.slice(0, w.n).map((x, i) => `<p class="${i === w.n - 1 ? 'now' : ''}"><b>${esc(x.q)}</b>${esc(x.t)}</p>`).join('')}<div class="wb">${more ? '<button class="btn sm why2" data-a="whymore">' + esc(w.chain[w.n].q) + '</button>' : ''}<button class="btn sm go" data-a="whyx">I get it</button></div></div>`; }
    const b = el.querySelector('.whybox'); b.scrollTop = b.scrollHeight;
  }
  function tapWhy(el) {
    const a = el.dataset.a; Snd.play('tap');
    if (a === 'whyx') U.why = null;
    else if (a === 'whymore') U.why.n++;
    else if (a === 'whys') { const ls = U.whys[+el.dataset.k] || []; U.why = ls.length === 1 && ls[0].why ? { chain: Tl.ladder(U.st, me(), ...ls[0].why), n: 1 } : { lines: ls }; }
    else U.why = { chain: Tl.ladder(U.st, me(), el.dataset.t, el.dataset.v), n: 1 };
    whyDraw();
  }
  // the round just finished: what happened to you, what is coming, and why
  function recapModal() {
    const st = U.st, was = U.was, s0 = me(); if (!was || was.r >= st.round) { U.was = U.was || Tl.snap(st, s0); return; }
    const R = Tl.recap(st, s0, was); U.was = Tl.snap(st, s0);
    const row = l => `<div class="wrow${l.good ? ' good' : l.bad ? ' bad' : ''}"><i class="ti">${l.c}</i><span>${esc(l.t)}</span>${whyB(l.why)}</div>`;
    modal({ cls: 'recap', html: `<h2>Round ${st.round} of ${X.game.rounds}</h2><div class="wrow big"><span>${esc(R.head)}</span>${whyB(['best'])}</div>${R.happened.length ? `<h3>What happened to you</h3>${R.happened.map(row).join('')}` : ''}${R.next.length ? `<h3>What comes next</h3>${R.next.map(row).join('')}` : ''}`, ok: 'Go!' });
  }
  // this step's chips, worked out once per state and plan
  function chipsNow() {
    const st = U.st, step = st.step; if (!step || step.who !== me()) return {};
    const key = st.round + '|' + st.log.length + '|' + step.k + '|' + (step.mid || '') + '|' + JSON.stringify(step.k === 'commit' ? U.plan : '') + '|' + (step.opts || []).join(',');
    if (U.chipKey !== key) { U.chipKey = key; U.chipMap = {}; for (const o of CG.chips(st, me(), step.k === 'commit' ? { plan: U.plan } : undefined)) U.chipMap[o.key] = o.chips; }
    return U.chipMap;
  }
  const chipsOf = key => chipsH(chipsNow()[key]);

  // ---------- the seat forecast: who holds each seat next round, and the next vote ----------
  function planProj() {
    // standing your plan brings: the faction that runs the most of your buildings gains 1 (ties: each of them)
    const st = U.st, step = st.step; if (!step || step.who !== me() || step.k !== 'commit') return null;
    const n = {}, tr = {}, at = {}; for (const c of Object.keys(U.plan)) if (/^b:/.test(U.plan[c]) && st.col[c]) (at[U.plan[c]] = at[U.plan[c]] || {})[st.col[c].loyal] = 1;
    for (const b of Object.values(at)) for (const k of Object.keys(b)) n[k] = (n[k] || 0) + 1;
    const mx = Math.max(0, ...Object.values(n)); if (mx) for (const k of Object.keys(n)) if (n[k] === mx) tr[k] = 1;
    return { tr: { [me()]: tr } };
  }
  function fcHtml() {
    const st = U.st; if (!st || st.over) return '';
    const proj = U.fcHover || planProj(), f = CG.forecast(st, Object.assign({ viewer: me() }, proj)), s0 = me();
    const rows = X.CZ.map(cz => {
      const a = st.cz[cz] || null, b = f.seats[cz] || null, ch = a !== b, d = X.czars[cz];
      const nmH = x => x ? `<b style="color:${seatCol(x)}">${esc(shortNm(x))}</b>` : '<span class="muted">—</span>';
      const how = (f.how || {})[cz] || 'rule';
      return `<div class="fr2${ch || how === 'vote' ? ' ch' : ''}${b === s0 && how !== 'vote' ? ' me' : ''}" data-a="czinfo" data-cz="${cz}" data-how="${how}" title="${esc(d.name)}: ${esc(d.can)} (${how === 'vote' ? 'chosen by vote' : how === 'held' ? 'held until the next vote' : 'goes by rule'}, after the crews come home)"><span class="ic">${d.icon}${how === 'vote' ? '🗳' : ''}</span>${how === 'vote' ? nmH(a) + '<span class="ar">→</span>vote' : ch ? nmH(a) + '<span class="ar">→</span>' + nmH(b) : nmH(a)}</div>`;
    }).join('');
    let el = '';
    if (f.election) el = `<div class="fel">🗳 A vote for President comes first</div>`; // who runs is not known yet, so no name is guessed
    const pl = proj && proj.tr && proj.tr[s0] ? Object.keys(proj.tr[s0]).filter(k => proj.tr[s0][k]).map(k => `<span style="color:${X.tracks[k].color}">${X.tracks[k].icon}${sgn(proj.tr[s0][k])}</span>`).join(' ') : '';
    const head = U.fcHover ? 'If you pick it' : proj && proj.wake ? 'With these picks' : proj && st.step && st.step.k === 'commit' ? 'With your plan' : 'Next round';
    return `<div id="forecast"><h3>Seats <small>${head}${pl ? ': ' + pl : ''}</small> <button class="belbtn" data-a="ldrs" title="Where every leader stands, and how far from you" aria-label="Where every leader stands"></button></h3><div class="fgrid">${rows}</div>${el}</div>`;
  }

  // ---------- how the colony feels about HALCYON, all round ----------
  const FACE = { 'deep trust': '◉', trust: '◉', uneasy: '⚖', doubt: '⚑', 'deep doubt': '⚑' };
  const shortWhy = w => String(w || '').split(/[:(;,]/)[0].trim();
  function moodFull() {
    const st = U.st, bd = CG.band(st);
    if (st.reckoned) return '<b>HALCYON is offline.</b>';
    const push = (U.pushes || []).slice(-4).reverse().map(p => `<div class="small"><b style="color:${p.n > 0 ? '#8fd48a' : '#8fc0f0'}">${pushW(p.n)}</b> ${esc(shortWhy(p.why))}</div>`).join('');
    return `<h3>${FACE[bd.side] || ''} ${esc(bd.name)}${st.lock === st.round ? ' 🔒' : ''}</h3><p class="small">The seesaw: does the colony lean on HALCYON, or go its own way? It never scores. ${st.lock === st.round ? 'Locked for this round\'s draw.' : 'It locks after the build, before the draw.'} The more we go our own way, the harder HALCYON bites after the Volcano. If we lean on it, it helps.</p>${U.aiLast ? `<p class="small" style="font-family:var(--serif);font-style:italic">HALCYON: “${esc(U.aiLast)}”</p>` : ''}${push}`;
  }
  function moodHtml() {
    const st = U.st; if (!st) return '';
    if (st.reckoned) return `<span class="face">✖</span><b>HALCYON offline</b>`;
    const bd = CG.band(st);
    const push = (U.pushes || []).slice(-3).reverse().map(p => `<i class="chip ${p.n > 0 ? 'pl' : 'ai'}" title="${esc(p.why)}">${p.n > 0 ? '▶'.repeat(Math.min(3, p.n)) : '◀'.repeat(Math.min(3, -p.n))}</i>`).join('');
    const ph = phone();
    return `<span class="face" title="${esc(bd.name)}">${FACE[bd.side] || '😐'}</span><div class="mtx"><b>${esc(bd.name)}</b> <span class="card">${(k => k === 'gift' ? `HALCYON helps` : `HALCYON bites ${Tl.HARD[k]}`)(CG.evCols(st).cols.ai)}${ph ? '' : ' after the Volcano'}</span>${push && !ph ? `<div class="push"><small class="muted">Last pushes</small> ${push}</div>` : ''}</div>`;
  }

  // ---------- the Volcano: a bag of cubes, one for every card played; 2 come out at each round's end ----------
  const cubeH = (j, cls) => `<i class="${cls || 'cube'}" data-job="${j}" style="--k:${X.jobs[j].color}" title="${esc(X.jobs[j].name)}">${X.jobs[j].icon}</i>`;
  // an event's text at the strength it fires: {n}, {2n}, {3n} are 1, 2, 3 at mild, ×1.5 restless, ×2 angry
  const evFill = (t, str) => { const m = X.bag.mult[str] || 1, f = k => Math.max(1, Math.round(k * m)); return t.replace(/\{(\d?)n\}/g, (_, k) => String(f(+(k || 1)))); };
  function towerHtml() {
    const st = U.st; if (!st) return '';
    const bag = st.bag || [], ph = phone();
    const od = CG.bagOdds(st).slice(0, 2);
    const ak = CG.evCols(st).cols.ai, aiT = o => { const A = X.events[o.key].ai; return ak === 'gift' ? 'gives a reward' : ph ? A.name : `${A.name}: ${evFill(A.short, ak)}`; };
    const f = od.length ? od.map(o => `<span class="odds" title="${esc(o.name)}: ${pct(o.p)} at the next draw. Then HALCYON ${ak === 'gift' ? 'gives a reward' : 'does ' + esc(aiT(o))}">${cubeH(o.a, 'oc')}${cubeH(o.b, 'oc')}${nu(pct(o.p))}<small class="aix">◉ ${esc(aiT(o))}</small></span>`).join('') : '<small>Empty</small>';
    const txt = `<div class="vtx"><b class="vn" title="${bag.length} cube${bag.length === 1 ? '' : 's'} in it: tap for more">Volcano</b><div class="twf" title="the likeliest pairs when 2 cubes come out at round end">${f}</div>${aethH()}</div>`;
    return ph ? `<div class="vrow">${volcSvg(bag)}<div class="vr">${txt}${ctlHtml()}</div></div>` : `<div class="vrow">${volcSvg(bag)}${txt}</div>${ctlHtml()}`;
  }
  // the dirty air on all four grids, and how hard it makes the Volcano bite
  function aethH() {
    const E = CG.evCols(U.st), k = E.cols.planet, nx = k === 'mild' ? X.aether.restless : k === 'restless' ? X.aether.angry : null;
    return `<div class="aeb ${k}" data-a="airinfo" title="Aether on all four grids: ${E.aether}. The more there is, the harder the Volcano bites: hard from ${X.aether.restless}, very hard from ${X.aether.angry}">${nu(`Æ${E.aether}${nx ? `/${nx}` : ''}`)}<b>${nu({ mild: 'soft', restless: 'hard', angry: 'very hard' }[k])}${wo((phone() ? '' : 'bites ') + { mild: phone() ? 'soft' : 'softly', restless: 'hard', angry: 'very hard' }[k])}</b></div>`;
  }
  // the Volcano itself: a mountain that fills with the cubes in the bag, layered by colour; a cube just dropped by a
  // seat has that seat's edge. out = the 2 cubes flying out of the crater (the round-end event)
  function volcSvg(bag, out) {
    const st = U.st, base = 68, top = 24, half = y => 14 + (y - 12) * 0.75, spots = q => { const r = []; for (let y = base - q; y >= top; y -= q + 1) { const w = 2 * half(y) - 8, n = Math.floor((w + 1) / (q + 1)); for (let i = 0; i < n; i++) r.push([60 - (n * (q + 1) - 1) / 2 + i * (q + 1), y]); } return r; };
    let q = 9, at = spots(q); while (at.length < bag.length && q > 3) at = spots(--q);
    const by = j => bag.filter(c => c.job === j), order = X.JOBS.slice().sort((a, b) => by(b).length - by(a).length); let i = 0;
    const g = order.map(j => `<g class="tw" data-job="${j}" fill="${X.jobs[j].color}"><title>${esc(X.jobs[j].name)}: ${by(j).length} in the Volcano</title>${by(j).map(c => { const p = at[i++]; return p ? `<rect class="tc"${c.r === st.round && c.s ? ` data-s="${c.s}" stroke="${seatCol(c.s)}"` : ''} x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" width="${q}" height="${q}" rx="1.2"/>` : ''; }).join('')}</g>`).join('');
    const fly = out ? `<path class="lava" d="M52 14 Q49 -8 34 -14 M68 14 Q71 -8 86 -14 M60 14 V-20"/>${out.map((j, k) => `<g transform="translate(${k ? 80 : 22} -32)"><g class="fly cube" data-job="${j}"><rect width="18" height="18" rx="4" fill="${X.jobs[j].color}"/><text x="9" y="13.5" text-anchor="middle" font-size="13" fill="#10161a">${X.jobs[j].icon}</text></g></g>`).join('')}` : bag.length ? '<path class="smoke" d="M56 9 q-5 -4 0 -8 M64 9 q5 -4 0 -8"/>' : '';
    return `<svg class="volc${out ? ' erupt' : ''}" viewBox="0 ${out ? -36 : 0} 120 ${out ? 108 : 72}" role="img" aria-label="The Volcano holds ${bag.length} cubes"><path class="rock" d="M3 71 L46 12 Q60 19 74 12 L117 71 Z"/>${g}<ellipse class="crater${bag.length || out ? ' hot' : ''}" cx="60" cy="13" rx="14" ry="4"/>${fly}</svg>`;
  }
  // the control tally, always on screen: per colour the cubes in, out and left; who controls it (people of that
  // faction awake + buildings one of them runs); the colour with the fewest left pays nothing at the end
  function leadW(j, last, place, own) { // the same row in words: who runs that colour, and where you stand
    const s0 = me(), top = SEATS.filter(s => place(s) === 1)[0]; if (last) return '<span class="wo lw">Pays nothing now</span>'; if (!top) return '<span class="wo lw">Nobody runs it yet</span>';
    return `<span class="wo lw">${top === s0 && !watching() ? '<b>You lead</b>' : `<b style="color:${seatCol(top)}">${esc(shortNm(top))} leads</b>, ${own ? (watching() ? esc(shortNm(s0)) + ' is ' : 'you are ') + ['1st', '2nd', '3rd'][own - 1] : watching() ? esc(shortNm(s0)) + ' is out' : 'you are out'}`}</span>`;
  }
  function ctlHtml() {
    const st = U.st, C = CG.control(st, me()), ph = phone(), s0 = me(), pd = st.draft && st.draft.r === st.round && (st.draft.played || {})[s0], last1 = pd && pd.length ? pd[pd.length - 1].job : null; // the card you played last, ticked
    const tick = j => j === last1 ? '<em class="lastp" title="the colour you played last">✓</em>' : '';
    const order = SEATS.slice().sort((a, b) => (b === s0) - (a === s0));
    const PL = ['1st', '2nd', '3rd'], tie = C.rule === 'drawn' ? ' Tied for fewest: the one with more drawn out is last.' : C.rule === 'tied' ? ' Tied for fewest: none of them would pay.' : '';
    const rows = X.JOBS.map(j => {
      const last = C.noPay.indexOf(j) >= 0, J = X.jobs[j], place = s => { const r = (C.rank[j] || []).find(x => x.s === s); return r && !last ? r.place : 0; };
      const tip = `${esc(J.name)} (${J.word}): ${C.in[j]} in, ${C.out[j]} drawn out, ${C.left[j]} left${last ? '. The fewest: pays nothing at the end' : ''}. Control: ${order.map(s => nm(s) + ' ' + C.ctl[j][s].n).join(', ')}`;
      const own = place(s0);
      if (ph) return `<div class="cr${last ? ' last' : ''}" data-job="${j}" style="--k:${J.color}" title="${tip}">${cubeH(j, 'oc')}<b class="nu">${C.left[j]}</b><span class="${last ? 'x' : 'pl'}">${last ? 'last' : own ? PL[own - 1] : '–'}</span>${tick(j)}</div>`;
      const who = order.map(s => { const k = place(s), q = C.ctl[j][s]; return `<span class="kc nu p${k}" style="--s:${seatCol(s)}" title="${esc(nm(s))}: ${q.people} ${esc(X.tracks[J.fac].name)} people awake + ${q.runs} buildings they run${k ? '. ' + PL[k - 1] + ' in control' : ''}">${q.n}</span>`; }).join('');
      return `<div class="cr${last ? ' last' : ''}" data-job="${j}" style="--k:${J.color}" title="${tip}">${cubeH(j, 'oc')}<span class="kl nu"><b>${C.left[j]}</b><small>${C.in[j]}−${C.out[j]}</small></span>${who}${leadW(j, last, place, own)}${tick(j)}</div>`;
    }).join('');
    const head = ph ? '' : `<div class="cr kh nu"><span class="kl" title="cubes left in the Volcano: in − drawn out"></span>${order.map(s => `<b class="kc" style="color:${seatCol(s)}" title="${esc(nm(s))}'s control">${s === s0 ? 'You' : esc(shortNm(s))}</b>`).join('')}</div>`;
    const top = Math.max(...SEATS.map(s => proj(s)));
    const foot = ph ? '' : `<div class="cr kf nu" title="points if the game ended now. Yours count your secret goal; theirs are hidden"><span class="kl">★</span>${order.map(s => `<b class="kc${top > 0 && proj(s) === top ? ' lead' : ''}" style="color:${seatCol(s)}">${proj(s)}</b>`).join('')}</div>`;
    return `<div id="ctl"${(st.bag || []).length ? '' : ' class="nu"'} title="Each number is control: your awake people of that colour + buildings they run. At the end the 3 biggest colours pay their cubes 1/2, 1/3, 1/6 to the top 3; the smallest pays nothing.${tie}">${head}${rows}${foot}</div>`;
  }
  function towerFull() {
    const st = U.st, od = CG.bagOdds(st), c = CG.evCols(st), byKey = {}; for (const o of od) byKey[o.key] = o.p;
    const colsTxt = `there is ${c.aether} Aether on the four grids, so the Volcano bites ${Tl.HARD[c.cols.planet]}. HALCYON ${c.cols.ai === 'gift' ? 'helps, because we lean on it' : 'then bites ' + Tl.HARD[c.cols.ai]}`;
    const rows = Object.keys(X.events).sort((a, b) => (byKey[b] || 0) - (byKey[a] || 0)).map(k => { const E = X.events[k], [a, b] = k.split('+'); return `<tr><td>${cubeH(a, 'oc')}${cubeH(b, 'oc')}</td><td><b>${esc(E.name)}</b>${byKey[k] ? ` ${pct(byKey[k])}` : ''}</td><td class="fire">${esc(E.planet.name)}: ${esc(evFill(E.planet.short, c.cols.planet || 'mild'))}</td><td${c.cols.ai !== 'gift' ? ' class="fire"' : ''}>${esc(E.ai.name)}: ${esc(evFill(E.ai.short, X.bag.mult[c.cols.ai] ? c.cols.ai : 'mild'))}</td></tr>`; }).join('');
    return `<h2>The Volcano</h2>${volcSvg(st.bag || [])}<p class="small">Every card played drops a cube of its colour in the Volcano. At each round's end 2 come out; the rest stay for later rounds. The pair names the event. First the Aether bites, on whoever the President picks. Then HALCYON answers the same two cubes, and the President picks again.</p><p class="small">${(st.bag || []).length} cubes now. Right now ${colsTxt}.</p><table class="evt"><tr><th></th><th>Event</th><th>♨ First, the Aether</th><th>◉ Then HALCYON</th></tr>${rows}</table>${ctlFull()}`;
  }
  // the whole tally, for the Volcano sheet: per colour cubes in, out, left and every leader's control (people + buildings)
  function ctlFull() {
    const st = U.st, C = CG.control(st, me());
    const head = `<tr><th>Colour</th><th>In</th><th>Out</th><th>Left</th>${SEATS.map(s => `<th style="color:${seatCol(s)}">${esc(shortNm(s))}</th>`).join('')}</tr>`;
    const rows = X.JOBS.map(j => `<tr${C.noPay.indexOf(j) >= 0 ? ' class="fire"' : ''}><td>${cubeH(j, 'oc')}${esc(X.jobs[j].name)}</td><td>${C.in[j]}</td><td>${C.out[j]}</td><td><b>${C.left[j]}</b>${C.noPay.indexOf(j) >= 0 ? ' ✖' : ''}</td>${SEATS.map(s => `<td title="${C.ctl[j][s].people} people + ${C.ctl[j][s].runs} buildings">${C.ctl[j][s].n}</td>`).join('')}</tr>`).join('');
    return `<h3>Who controls each colour</h3><p class="small">Control = your people of that colour awake + the buildings one of them runs. At the end the 3 colours with the most cubes left pay 1/2, 1/3, 1/6 to the top 3 in control; ✖ pays nothing. On the small Volcano, ✓ marks the colour you played last.</p><table class="evt">${head}${rows}</table>`;
  }
  // the event card: the 2 cubes, the event, the column(s) that fired and why, who chose and who got hit
  const E2 = e => X.events[e.key];
  function teventHtml(e, a) {
    const E = X.events[e.key], s0 = watching() ? null : me(), names = l => l.map(x => x === s0 ? 'You' : esc(P(x).name)).join(' and ');
    const you = e.to.indexOf(s0) >= 0, ayou = a && !a.gift && a.to && a.to.indexOf(s0) >= 0, won = a && a.gift && a.to.indexOf(s0) >= 0;
    const by = x => x === e && !e.to.length ? 'It passes them by: the 2 it could reach know how to' : x.chooser ? `${x.chooser === s0 ? 'You' : esc(P(x.chooser).name)} (${esc(Tl.jim(U.st))}) picked` : x.far ? `The 2 farthest from ${x.far === s0 ? 'you' : esc(P(x.far).name)} (${esc(Tl.jim(U.st))}):` : 'There is no President, so it went to', ch = by(e);
    const ai = !a ? '' : a.gift ? `<div class="ok"><b>◉ HALCYON gives a reward</b><div class="small">${a.n} metal, because the colony leans on it.</div><p class="etarget">${by(a)} <b>${names(a.to)}</b>.</p></div>` : a.none ? `<div><b>◉ HALCYON</b><div class="small">wants to answer, but ${a.far ? 'the 2 it could reach have' : 'everybody has'} locked it out.</div></div>`
      : `<div><b>◉ Then HALCYON: ${esc(E.ai.name)}</b> <span class="tiny ewhy">${esc(a.why || '')}: bites ${Tl.HARD[a.str]}</span><div class="small">${esc(evFill(E.ai.text, a.str))}</div><p class="etarget">${by(a)} <b>${names(a.to)}</b>.</p></div>`;
    return `<div class="tevent">${volcSvg(U.st.bag || [], e.cubes)}<h2 class="ename">${esc(E.name)}</h2><div class="ecol"><div><b>♨ The Aether: ${esc(E.planet.name)}</b> <span class="tiny ewhy">${esc(e.why || '')}: bites ${Tl.HARD[e.str]}</span><div class="small">${esc(evFill(E.planet.text, e.str))}</div><p class="etarget"><span class="echooser">${ch}</span> <b>${names(e.to) || 'Walk softly'}</b>.</p></div>${ai}</div><div class="wrow"><span>${you && ayou ? 'Both of them hit you!' : you ? 'The Aether hits you!' : ayou ? 'HALCYON hits you!' : won ? 'The reward is yours!' : a && a.gift ? 'It did not hit you this time.' : 'Neither of them hit you this time.'}</span>${whyB([ayou && !you ? 'least' : 'bite'])}</div></div>`;
  }

  // ---------- the AI's voice ----------
  function warmth() {
    const st = U.st; if (!st) return 0;
    if (st.reckoned) return 3;
    return clamp((st.round >= 4 ? 1 : 0) + (st.round >= 8 ? 1 : 0) + (st.doubt >= 9 ? 1 : 0) + (st.doubt >= 11 ? 1 : 0) - (st.doubt <= 2 ? 1 : 0), 0, 3);
  }
  function aiSay(kind, force) {
    const st = U.st; if (!st || (st.reckoned && !force)) return;
    const L = X.ai.lines[kind]; if (!L) return;
    const w = warmth(), set = L[Math.min(w, L.length - 1)];
    const line = set[(U.aiN++) % set.length].replace('{r}', st.round);
    setAi(line, w);
  }
  function setAi(line, w) {
    const el = $('aiLine'); if (!el) return;
    el.textContent = line; el.classList.remove('glitch'); void el.offsetWidth; if (w >= 2) el.classList.add('glitch');
    const f = $('aiFace'); f.classList.remove('talk'); void f.offsetWidth; f.classList.add('talk');
    U.aiLast = line; Snd.play('ai', w);
    // the AI's line stays while it is news, then fades (its face stays; the log keeps every line)
    el.style.opacity = 1; clearTimeout(U.aiHush); U.aiHush = setTimeout(() => { el.style.opacity = 0; }, 6000 / Math.sqrt(U.speed || 1));
    const k = [1, 0.75, 0.45, 0.2][w];
    f.style.boxShadow = `0 0 ${8 + 14 * k}px rgba(242,194,122,${0.3 + 0.6 * k})`;
    f.style.filter = `saturate(${0.4 + k * 0.8})`;
    if (phone() && !(U.st && U.st.step && U.st.step.who === me() && !busy())) caption(`HALCYON: “${line}”`, 'ai'); // (never over your own move's instruction)
  }

  // ---------- beats: one thing at a time on screen ----------
  function beat(d, fn) { U.beats.push({ d, fn }); }
  const busy = () => !!(U.modal || U.beats.length || now() < U.beatUntil);
  U.busy = busy;
  const touring = () => U.tourAt != null && U.tourAt >= 0 && U.tourAt < 99;
  function tickBeats() {
    if (U.modal || U.paused || touring()) return;
    let guard = 0;
    while (!U.modal && U.beats.length && now() >= U.beatUntil && guard++ < 50) {
      const b = U.beats.shift();
      try { if (b.fn) b.fn(); } catch (e) { console.error(e); }
      U.beatUntil = now() + (b.d || 0) / pace();
      if (b.d) break;
    }
    if (!U.beats.length && U.sshow && !U.modal) { U.sshow = null; renderTop(); renderGrid(); goalLine(); }
    if (!busy() && U.needRender) { U.needRender = false; render(); }
  }
  function skipBeats() { U.hush = 0; const bs = U.beats; U.beats = []; U.beatUntil = 0; for (const b of bs) { try { if (b.fn && b.keep) b.fn(); } catch (e) { /* skip */ } } }
  let capT = 0;
  // messages have a place of their own, off the board: above it on a computer, under it on a phone (on your move there, and on a short window: where the instruction stands), one at a time
  function caption(text, cls, secs) {
    const el = $('cap'); if (phone()) $('feed').style.setProperty('--nowh', Math.max(30, $('now').offsetHeight) + 'px'); // (on your move it takes the place of the heading for a moment)
    el.innerHTML = text; el.className = 'on' + (cls ? ' ' + cls : ''); clearTimeout(capT);
    capT = setTimeout(() => el.classList.remove('on'), Math.max(1400, (secs || 2.6) * 1000 / Math.sqrt(U.speed)));
  }
  // the round's list of what happened to you, with why (Your standing, This round, the log)
  function note(r, h, rv, sh) { U.notes.push({ r, h, s: sh || null, rv: rv ? 1 : 0, t: now() }); if (U.notes.length > 400) U.notes.shift(); if (document.body.classList.contains('lull')) lull(1); }
  const RESW = { metal: 'metal', rare: 'rare metal', art: 'artifact', goods: 'trade goods', food: 'food', o2: 'water', energy: 'energy', bps: 'blueprint' };
  const STASHK = ['metal', 'rare', 'art', 'goods', 'bps', 'food', 'o2', 'energy'];
  const sgn = n => (n > 0 ? '+' : '−') + Math.abs(n);
  const trN = (k, n, why) => `<b style="color:${X.tracks[k].color}">${X.tracks[k].name} ${sgn(n)}</b> ${esc(clip(why, 11))}`;
  const stN = (k, n, why) => `<b style="color:${resCol(k)}">${resIco(k)}${sgn(n)} ${RESW[k]}</b> ${esc(clip(why, 10))}`;
  const trS = (k, n, why) => `<b style="color:${X.tracks[k].color}">${X.tracks[k].icon}${sgn(n)}</b> ${esc(clip(why, 9))}`;
  const stS = (k, n, why) => `<b style="color:${resCol(k)}">${resIco(k)}${sgn(n)}</b> ${esc(clip(why, 9))}`;
  const trLine = (k, n, why) => `<b style="color:${X.tracks[k].color}">${sgn(n)} ${X.tracks[k].name}</b>: ${esc(why)}`;
  const resIco = k => k === 'bps' ? '📜' : X.res[k].icon, resCol = k => k === 'bps' ? '#e6d6a8' : X.res[k].color;
  const stLine = (k, n, why) => `<b style="color:${resCol(k)}">${sgn(n)} ${resIco(k)} ${RESW[k]}${Math.abs(n) > 1 && /t$|blueprint/.test(RESW[k]) ? 's' : ''}</b>: ${esc(why)}`;
  const stashNow = k => k === 'bps' ? P(me()).bps : (P(me()).stash[k] || 0);
  const stashShown = k => U.sshow && U.sshow[k] != null ? U.sshow[k] : stashNow(k);
  const ZS = ['NW', 'NE', 'SW', 'SE'];

  // ---------- modals ----------
  // a big moment that matters to you: one at a time, and it waits for your tap
  const moment = html => modal({ html, ok: 'OK' });
  function modal(o) { U.mq.push(o); if (!U.modal) nextModal(); }
  function nextModal() {
    const o = U.mq.shift(); if (!o) { U.modal = null; $('modal').classList.remove('on'); render(); return; }
    U.modal = o;
    $('mbox').className = 'mbox' + (o.cls ? ' ' + o.cls : '');
    $('mbox').innerHTML = o.html + (o.btns === false ? '' : `<div class="mbtns">${(o.btns || [{ id: 'ok', t: o.ok || 'Continue', go: 1 }]).map(b => `<button class="btn${b.go ? ' go' : ''}" data-mb="${b.id}"${b.dis ? ' disabled' : ''}>${b.t}</button>`).join('')}</div>`);
    $('modal').classList.add('on');
    for (const b of $('mbox').querySelectorAll('[data-mb]')) b.onclick = () => { Snd.play('tap'); const id = b.dataset.mb; const cb = o.on && o.on[id]; closeModal(); if (cb) cb(); };
    if (o.mount) o.mount($('mbox'));
    moreHint();
  }
  function closeModal() { U.modal = null; $('modal').classList.remove('on'); setTimeout(() => { if (!U.modal) nextModal(); }, 30); }
  $('modal').addEventListener('click', e => { if (e.target === $('modal') && U.modal && U.modal.dismiss) closeModal(); });

  // ---------- acting ----------
  function act(a) {
    const st = U.st; if (!st || !st.step || st.step.who !== me() || watching()) return false;
    if (U.net) return netAct(me(), a);
    const n = CG.apply(RAW, me(), a);
    if (n.lastRefused) { caption('✕ ' + esc(n.lastRefused.why), 'bad'); Snd.play('bad'); return false; }
    U.st = n; Snd.play('pick');
    play(n.ev, true);
    saveNow();
    render();
    return true;
  }
  function botStep() {
    const st = RAW; if (!st || st.over || !st.step || st.step.who === me()) return;
    const s = st.step.who, a = CG.botAction(st, s);
    const n = CG.apply(st, s, a);
    if (n.lastRefused) { console.error('bot refused', s, a, n.lastRefused); return; }
    U.st = n; play(n.ev); render();
  }
  function tickBots() {
    const st = RAW; if (!st || U.ended) return;
    if (U.net) return netTick();
    if (st.over) { if (!busy()) endGame(); return; }
    if (busy() || !st.step || st.step.who === me()) return;
    const t = now();
    if (U.paused || touring()) return;
    if (!U.botAt) { U.botAt = t + 0.45 / pace(); return; }
    if (t < U.botAt) return;
    U.botAt = 0; botStep();
  }

  // ---------- the round's four steps ----------
  const STEPOF = { open: 0, pick: 1, nominate: 1, give: 3, prize: 3, claim: 3, side: 1, lock: 4, votes: 2, supply: 2, pledged: 2, announce: 2, commit: 2, muster: 2, reply: 4, round: 1, wake: 1, election: 1, seats: 1, order: 1, board: 2, deal: 2, draft: 2, pass: 2, recommend: 2, resolve: 3, report: 3, market: 4, answer: 4, mission: 3, hurt: 3, sabotage: 3, find: 3, meet: 3, grant: 3, produce: 3, perk: 4, perkOffer: 4, build: 4, approve: 4, burn: 4, punish: 4, tower: 4, hit: 4, roundEnd: 4, place: 0 };
  const PHNAME = { open: 'Wake your crew', pick: 'Pods open', nominate: 'Who runs for President?', law: 'A new law', give: 'A tie for the prize', prize: 'Prizes', claim: 'Pick a prize', side: 'Your secret goal', lock: 'The seesaw locks', votes: 'The votes', supply: 'Supplies for the trips', pledged: 'Supplies', announce: 'Which trips go', commit: 'Who goes where?', muster: 'Everybody shows who they sent', report: 'How the trips went', market: 'Trade', answer: 'An offer for you', perk: 'A blueprint', reply: 'HALCYON answers', place: 'Set up', round: 'A new round', wake: 'Pods open', election: 'Election', seats: 'Seats', order: 'The AI\'s order', board: 'Missions', deal: 'The deal', draft: 'Vote with a card', pass: 'Cards shown', tower: 'The Volcano draws', hit: 'Who it hits', recommend: 'President\'s pick', resolve: 'Missions', mission: 'Missions', hurt: 'An accident', sabotage: 'Night work', find: 'A find', meet: 'Survivors', grant: 'Land grant', produce: 'Payout', perkOffer: 'Blueprints', build: 'Build', approve: 'Metal request', burn: 'The colony eats', punish: 'A shortage', roundEnd: 'Round end' };
  const phaseKey = st => (st.todo[0] || 'round').split(':')[0];

  // ---------- render ----------
  // (called again before the choices are drawn: the last animation can end after the rest of the screen was drawn)
  function makeRoom() {
    const st = U.st; if (!st) return;
    // a phone has no room for the board and your choices at full size. Landing, building and sending share the screen with
    // the board; on any other choice of yours, and on the other tabs, the board steps aside. Set before the grid is drawn.
    const myMove = !!st.step && st.step.who === me() && (!busy() || (OPENLY.test(st.step.k) && U.shown === shownKey(st.step))) && !st.over, onBoard = ['place', 'build', 'commit'].indexOf((st.step || {}).k) >= 0;
    const mk = myMove ? st.round + '.' + st.step.k + '.' + (st.step.pass || '') : ''; if (mk && mk !== U.roomK && (phone() || innerHeight <= 740)) $('cap').classList.remove('on'); U.roomK = mk; // your move starts with its instruction, not the last message
    document.body.classList.toggle('handup', phone() && (U.tab !== 'do' || (myMove && !onBoard)));
    document.body.classList.toggle('dealt', phone() && U.tab === 'do' && !U.st.over && !!U.st.step && U.st.step.k === 'draft' && U.st.step.who === me());
    document.body.classList.toggle('sending', phone() && U.tab === 'do' && assigningNow());
    document.body.classList.toggle('boardup', phone() && U.tab === 'do' && myMove && onBoard);
    document.body.classList.toggle('tight', phone() && !document.body.classList.contains('handup')); // the board is up: the strips above it share one line
  }
  function render() {
    const st = U.st; if (!st) return;
    if (U.hush && !busy() && !U.mq.length) U.hush = 0;
    if (U.hush) { makeRoom(); renderPanel(); return; } // votes are being counted: nothing else on the screen may tell who won
    // when it becomes your turn to build or place, come back from the planet map to your grid
    const sk = st.step && st.step.who === me() && !busy() ? st.round + ':' + st.step.k : null;
    if (sk && sk !== U.lastSk) { U.lastSk = sk; if (U.map && ['build', 'place', 'commit', 'market'].indexOf(st.step.k) >= 0) setMap(false); else if (!U.map && !phone() && ['draft', 'supply', 'announce', 'recommend'].indexOf(st.step.k) >= 0) { setMap(true); mapTags(); } }
    makeRoom();
    if (assigningNow() && !watching()) ensurePlan(); // (before anything is drawn: those who stay at their building are not free)
    renderTop(); renderLeft(); renderGrid(); renderCrew(); renderRivals(); renderPanel();
    document.body.classList.toggle('reck', !!st.reckoned);
    $('ai').classList.toggle('cracked', !!st.reckoned);
  }
  U.render = render;
  U.act = a => act(a);
  U.skipAll = () => skipBeats();
  U.showInfo = b => showInfoOnly(b); U.whyNot = b => whyNot(b);

  // a small amount as a heap you can see: +3 food is three leaves
  function heapH(ico, n) { const a = Math.abs(n); return `${n < 0 ? '−' : '+'}${a <= 3 ? ico.repeat(a) : ico + a}`; }
  // the pot without numbers: how full each part is, and whether it lasts the night
  function gaugeH(k, v, need) {
    const full = k === 'metal' ? 16 : Math.max(12, need * 2.5), lv = v <= 0 ? 0 : clamp(v / full, 0.06, 1), c = k === 'metal' ? '' : v < need ? ' g0' : v < need * 1.4 ? ' g1' : ' g2';
    return `<span class="wo gauge${c}"><b>${resI(k)}</b><i><u style="width:${Math.round(100 * lv)}%"></u></i></span>`;
  }
  function renderTop() {
    if (U.hush) return;
    const st = U.st, ph = phaseKey(st), sn = STEPOF[ph];
    $('rndT').textContent = st.round ? (phone() ? `R${st.round}/${X.game.rounds}` : `Round ${st.round} / ${X.game.rounds}`) : 'Landing';
    // a phone's panel heading names the phase, so only your place stands here
    $('phT').textContent = [phone() ? '' : PHNAME[ph] || '', st.round && U.nums ? `★${proj(me())}` : '', st.round ? ['', '1st', '2nd', '3rd', '4th'][Tl.table(st, me()).place] : ''].filter(Boolean).join(' · ');
    for (const el of $('steps').children) { const k = +el.dataset.s; el.className = k === sn ? 'on' : k < sn ? 'done' : ''; }
    // the pot: numbers tick toward the real value
    const TN = CG.tonight(st), need = { o2: TN.o2.all, food: TN.food.all, energy: TN.energy.all }; // everything tonight takes, not only the meals
    let h = phone() ? '' : `<span class="glab">Shared<br>pot</span>`; // a phone's tour names the pot
    for (const k of RES4) {
      const v = st.pot[k], low = k !== 'metal' && v < need[k];
      h += `<div class="rs${low ? ' low' : ''}" title="${X.res[k].name} in the shared pot${k !== 'metal' ? `; tonight takes ${need[k]} in all. Tap to see on what` : '. Mines put 1 of their metal in each round; withdrawals and trades take it out'}"><b class="nu" data-pot="${k}">${resI(k)} ${U.disp[k] == null ? v : U.disp[k]}</b>${gaugeH(k, v, need[k])}<small class="nu">${k === 'metal' ? '·' : phone() && v >= 2 * need[k] ? '·' : '−' + need[k]}</small></div>`; // a phone shows the use only when it is close
      U.potGoal = U.potGoal || {}; U.potGoal[k] = v;
    }
    h += `<div class="rs nu" title="Colonists still asleep in the pods"><b>❄ ${st.pods}</b><small>❄</small></div>`;
    $('pot').innerHTML = h;
    $('stash').innerHTML = phone() ? '' : stashHtml();
    // the seesaw
    const locked = st.lock === st.round;
    $('seesaw').classList.toggle('locked', locked); $('doubt').classList.toggle('locked', locked);
    $('seesaw').title = `The seesaw: HALCYON at one end, our own way at the other (never scores). ${locked ? 'Locked for this round\'s draw.' : 'Cards, crews, buildings and finds push it; it locks before the draw.'}`;
    $('doubt').innerHTML = `<div class="lab"><span>◉${phone() ? '' : ' HALCYON'}</span><b>${locked ? '🔒 ' : ''}${nu(moodLabel(st.doubt))}</b><span>${phone() ? '' : 'Our own way '}⚑</span></div><div class="bar"><i style="left:${100 * st.doubt / X.doubt.max}%"></i></div>`;
    $('lawBox').innerHTML = st.law ? `<b style="color:${X.tracks[st.law.fac].color}" title="${esc(lawDef(st.law.id).text)}">⚖ ${esc(lawDef(st.law.id).name)}</b><span title="${esc(X.tracks[st.law.fac].name)} rules">${X.tracks[st.law.fac].icon} · vote r${X.game.elections.find(r => r > st.round) || '—'}</span>` : '<b>⚖ No law</b>vote r1';
    // how the colony leans: on the left on a big screen, in the top bar on a phone
    const mood = $('mood'), host = phone() ? $('top') : $('left');
    if (mood.parentElement !== host) { if (phone()) host.appendChild(mood); else host.insertBefore(mood, $('meBox')); }
    mood.innerHTML = moodHtml();
    const tow = $('tower'); if (tow) { if (tow.parentElement !== host) { if (phone()) host.appendChild(tow); else host.insertBefore(tow, $('meBox')); } tow.innerHTML = towerHtml(); }
    // the draft has no row of colonies, so your own stands beside the seesaw
    if (phone()) { let o = $('ownTop'); if (!o) { o = document.createElement('div'); o.id = 'ownTop'; o.dataset.a = 'own'; $('top').appendChild(o); } o.title = 'Your colony: tap to see it big'; o.innerHTML = `<canvas data-mini="${me()}"></canvas>`; drawMini(o.firstChild, me(), 50); o.style.top = $('seesaw').offsetTop + 'px'; }
    $('spd').textContent = U.speed + '×';
  }
  // your own stash: what only you can spend. Changes pulse, with the amount, as their reason shows below.
  function stashHtml() {
    const p = P(me()), d = U.sdelta || {}, v = k => stashShown(k);
    const dl = k => d[k] ? `<small class="sd" style="color:${d[k] > 0 ? '#9be39b' : '#ff9a7a'}">${sgn(d[k])}</small>` : '';
    const mini = (k, word) => `<span class="mi${d[k] ? ' pulse' : ''}${v(k) ? '' : ' nu'}" title="${esc(word)}">${resIco(k)}<b data-stash="${k}">${v(k)}</b>${dl(k)}</span>`;
    const extra = ['food', 'energy', 'o2'].filter(k => v(k) > 0).map(k => mini(k, 'your own ' + X.res[k].name.toLowerCase() + ': covers you in a shortage')).join('');
    return `<span class="glab" data-a="stashinfo">${watching() ? esc(shortNm(me())) : 'Yours'}</span><div class="rs mine${d.metal ? ' pulse' : ''}" title="Your own metal: you build with it, and only you can spend it. The pot's metal is shared."><b>${resI('metal')} <span data-stash="metal">${v('metal')}</span>${dl('metal')}</b></div>`
      + `<div class="rs mine wide${['rare', 'art', 'goods', 'bps', 'food', 'energy', 'o2'].some(k => v(k)) ? '' : ' nu'}" title="rare metal · artifacts · trade goods · blueprints (tap Your stash for more)"><b>${mini('rare', 'rare metal: Tier 3 needs one')}${mini('art', 'artifacts: Tier 3 can use one')}${mini('goods', 'trade goods: swap for water, food, energy or metal')}${mini('bps', 'blueprints: build without one prerequisite')}${extra}</b></div>`;
  }


  const lawDef = id => { for (const k of TR) { const l = X.laws[k].find(l => l.id === id); if (l) return Object.assign({ fac: k }, l); } return null; };

  // the box scrolls: all of this round's lines are in it
  const roundNotes = () => notesHtml(Math.max(phone() ? 30 : 14, U.notes.filter(n => !n.rv && n.r === U.st.round).length));
  function meHtml() {
    const st = U.st, p = Object.assign({}, P(me())), op = st.step; if (op && op.k === 'wake' && op.open && op.who === me()) { p.tr = Object.assign({}, p.tr); for (const id of op.cur) if (st.col[id]) p.tr[st.col[id].loyal]--; } // your picks are asleep: their sides don't show
    const mx = Math.max(12, ...SEATS.map(s => Math.max(...TR.map(k => P(s).tr[k]))));
    let h = goalHtml() + `<h3 title="Standing picks the Czars and the President, and breaks ties in control. It is not points.">Standing <small>tap a line: where it comes from</small></h3>`;
    for (const k of TR) {
      const v = p.tr[k], d = U.trk[k] || 0;
      h += `<div class="trk${d ? ' pop' : ''}" data-a="why" data-t="parts" data-v="${k}" title="${esc(X.tracks[k].what)}: ${esc(X.tracks[k].up)}"><span>${trI(k)}</span><span class="bar"><i style="width:${100 * clamp(v, 0, mx) / mx}%;background:${X.tracks[k].color}"></i></span><b>${nu(v)}${d ? `<small style="color:${d > 0 ? '#9be39b' : '#ff9a7a'};font-size:max(11px,var(--tx))">${wo(d > 0 ? '▲' : '▼')}${nu(` ${d > 0 ? '+' : ''}${d}`)}</small>` : ''}</b></div>`;
    }
    if (!st.reckoned) {
      const z = CG.zoneAt(p.meter), zd = X.zones.find(x => x.id === z);
      h += `<div class="small muted" style="margin-top:6px" title="+ ${esc(zd.gets)}  − ${esc(zd.costs)}">AI: <b style="color:${zd.color}">${zd.icon} ${zd.name}</b></div><div id="meter" title="+ ${esc(zd.gets)}  − ${esc(zd.costs)}">`;
      for (let m = -5; m <= 5; m++) { const zz = X.zones.find(x => m >= x.min && m <= x.max); h += `<span class="${m === p.meter ? 'me' : ''}" style="background:${zz.color}">${m === p.meter ? '●' : ''}</span>`; }
      h += `</div>`;
    }
    if (phone()) h += `<div class="small" style="margin-top:6px">Stash: ${['metal', 'rare', 'art', 'goods', 'bps'].map(k => `${resIco(k)}${stashShown(k)}`).join(' ')}</div>`;
    if (p.plots) h += `<div class="small" style="margin-top:4px;color:#b9d98a">⊞ ${p.plots} plots to open</div>`;
    if (phone()) h += roundNotes(); // on a wide screen they go under the seats, so the seats stay in view
    if (p.perks.length) h += `<div class="tiny muted" style="margin-top:4px" title="Your blueprints: ${p.perks.map(k => esc(X.perks[k].name + ': ' + X.perks[k].text)).join('; ')}">${p.perks.map(() => '📜').join('')}</div>`;
    return h;
  }
  // your secret goal: only you see it (and a rival who tapped the line). Both sides until you pick one after round 3
  function goalHtml() {
    if (watching() && !U.st.over) return `<div><h3>${esc(P(me()).name)}</h3><p class="small muted">🎯 Their secret goal shows at the end.</p></div>`;
    const st = U.st, s0 = me(), g = CG.goalProgress(st, s0), G = X.goals[g.goal];
    // one short line a side: what counts, how many now, and the next step (the full steps in the tooltip); once a
    // side is picked only it shows
    const side = sd => { const S = G[sd], n = g.n[sd], k = g.step[sd], nx = S.steps[k]; return `<div class="gs${g.side === sd ? ' on' : ''}" title="${esc(S.text)}: ${S.steps.map((t, i) => t + ' for ' + X.goalPts[i]).join(', ')} points"><b>${sd === 'ai' ? '◉' : '⚑'}</b> ${esc(S.text)}${nu(`: <b>${n}</b>`)}${nx != null ? `${nu(`<span class="tiny">/${nx} (+${X.goalPts[k]})</span>`)}${wo(` <span class="gp">${S.steps.map((x, i) => i < k ? '●' : '○').join('')}</span>`)}` : ' <span class="ok">✓</span>'}</div>`; };
    const peek = (P(s0).peek || []).map(o => `<div class="tiny muted">${esc(nm(o))}: ${esc(X.goals[P(o).goal].name)} goal</div>`).join('');
    return `<div id="goal" data-goal="${g.goal}" title="Your secret goal. Only you see it. It pays ${X.goalPts.join(', ')} points at its steps; the side is picked after round ${X.goalSideAt - 1}."><h3>🎯 ${esc(G.name)} <small>${g.side ? '+' + g.pts : ''}</small></h3>${g.side ? side(g.side) : side('ai') + side('planet')}${peek}</div>`;
  }
  // Latest: one short line per change, grouped by round; tap a line for the whole story
  function notesHtml(mx) {
    const ln = U.notes.filter(n => !n.rv).slice(-mx).reverse();
    if (!ln.length) return '<div class="notes"><div class="nh">Latest</div><div class="tiny muted">Each gain and loss shows here, with why.</div></div>';
    let h = '<div class="notes">', r = null;
    for (const n of ln) {
      if (n.r !== r) { r = n.r; h += `<div class="nh">${r === U.st.round ? 'This round' : 'Round ' + r}</div>`; }
      h += `<div class="nl${now() - n.t < 4 / Math.sqrt(U.speed) ? ' fresh' : ''}" data-a="note" data-i="${U.notes.indexOf(n)}">${n.s || n.h}</div>`;
    }
    return h + '</div>';
  }
  // research and the tech tree: three branches of three, bought in the Build step
  const rsH = k => `<span class="rsk" style="--k:${X.research[k].color}" title="${esc(X.research[k].full)}: from ${esc(X.research[k].from)}">${X.research[k].icon}<b>${P(me()).research[k]}</b></span>`;
  function techTree(buy) {
    const st = U.st, s0 = me(), p = P(s0);
    return `<div class="ttree">${X.RK.map(k => { const R = X.research[k]; return `<div class="tcol" style="--k:${R.color}"><div class="th3">${R.icon} ${esc(R.name)} <b>${p.research[k]}</b><small>from ${esc(R.from)}</small></div>${X.TECHS.filter(id => X.techs[id].kind === k).map(id => { const T = X.techs[id], own = CG.tech(st, s0, id), why = CG.techWhy(st, s0, id); return `<button class="tt${own ? ' have' : !why ? ' can' : ''}" data-a="${buy && !own ? 'tech' : 'techinfo'}" data-id="${id}" title="${esc(own ? 'Yours for good' : why || 'You can learn this')}"><b>${own ? '✓ ' : ''}${esc(T.name)}<i>${own ? '' : CG.techCost(st, s0, id) + R.icon}</i></b><span>${esc(T.text)}</span></button>`; }).join('')}</div>`; }).join('')}</div>`;
  }
  function techSheet() { modal({ dismiss: 1, html: `<h2>⚛ What you know</h2><p class="small">Scientists who go on a trip that works bring research home. In the Build step you spend it on these, for good. Each branch opens from the top down.</p>${techTree(0)}<div class="wrow"><span>Why learn things?</span>${whyB(['science'])}</div>`, ok: 'Close' }); }
  function techBox() {
    const st = U.st, p = P(me()), n = CG.awake(st, me()).filter(c => c.spec === 'scientist').length;
    return `<div data-a="techtree"><h3>⚛ Research <small>${n} Scientist${n === 1 ? '' : 's'}</small></h3><div class="rsl">${X.RK.map(rsH).join('')}</div>${p.techs.length ? `<div class="tiny">${p.techs.map(id => `<span title="${esc(X.techs[id].text)}">✓ ${esc(X.techs[id].name)}</span>`).join(' · ')}</div>` : '<div class="tiny muted">Tap for the tech tree</div>'}</div>`;
  }
  // how a seat was won, in a few words (the full reason is on the seat's card)
  function czHow(w) {
    if (!w) return '';
    if (w.how === 'elected' || w.how === 'heir') return `${U.st.pres ? U.st.pres.name + ', ' : ''}${w.how === 'heir' ? `next in the vote, since round ${w.r}` : `elected in round ${w.r}`}`;
    if (w.how === 'first') return `first in the seat order, round ${w.r}`;
    if (w.how === 'crisis') return `empty since round ${w.r}: a crisis`;
    if (w.how === 'none') return `empty: nobody fits (round ${w.r})`;
    return `since round ${w.r}: ${w.by ? { only: 'the only one who fits', seats: 'fewest seats', near: 'closest to the President', total: 'least standing', order: 'first in the seat order' }[w.by] : 'appointed'}`;
  }
  function czarsHtml() {
    const st = U.st, nx = X.game.elections.find(r => r > st.round);
    let h = `<h3 data-a="seats" style="cursor:pointer">Czars <button class="btn sm" data-a="seats">Who is next?</button> <small>${nx ? 'next election: round ' + nx : 'no more elections'}</small></h3>`;
    for (const cz of X.CZ) {
      const d = X.czars[cz], s = st.cz[cz], w = (st.czWhy || {})[cz];
      const rc = cz === 'president' ? null : CG.seatRace(st, cz).filter(r => !r.holds).sort((a, b) => b.ok - a.ok || a.bar - b.bar || a.need.reduce((x, y) => x + y.n, 0) - b.need.reduce((x, y) => x + y.n, 0))[0];
      h += `<div class="czr small" data-a="czinfo" data-cz="${cz}" title="${esc(d.can)}. ${esc(d.does)}"><span style="width:16px;text-align:center">${d.icon}</span><span style="flex:1">${esc(d.name)}${w && (w.s === s || !s) ? `<br><span class="tiny muted">${esc(czHow(w))}</span>` : ''}${rc ? `<br><span class="tiny muted">Next: ${esc(Tl.race(st, me(), rc, cz))}</span>` : ''}</span><b style="color:${s ? seatCol(s) : '#777'}">${s ? esc(nm(s)) : '—'}</b></div>`;
    }
    return h;
  }
  function stashSheet() {
    const st = U.st, p = P(me()), row = (k, what) => `<div class="sl"><span>${resIco(k)} <b>${stashNow(k)}</b> ${RESW[k]}${stashNow(k) === 1 || /s$/.test(RESW[k]) ? '' : 's'}</span><span class="muted">${what}</span></div>`;
    modal({ dismiss: 1, html: `<h2>Yours, and everybody's</h2><div class="two"><div><b>Yours alone</b><p class="small">Your stash, below. Nobody else can spend it. If you are blamed for a shortage, it pays first.</p></div><div><b>Everybody's</b><p class="small">The shared pot on top: water, food, power, metal. Every building fills it, everybody eats from it, and the trips take their packs from it.</p></div></div><h3>Your stash ${whyB(['yours'])}</h3>
      <div class="score">${row('metal', 'builds your buildings')}${row('rare', 'a Tier 3 building needs one (or an artifact)')}${row('art', 'stands in for rare metal')}${row('goods', 'swap one for water, food, energy or metal')}${row('bps', 'build without one prerequisite')}${['food', 'o2', 'energy'].filter(k => stashNow(k)).map(k => row(k, 'pays for you if you are blamed for a shortage')).join('')}</div>
      <p class="small muted">Metal comes from your mines and refineries, missions, finds, trades, the pot (ask in the Build step), scrapping (half back), and 1 a round for each Czar seat you keep. Every change shows with its reason under Your standing.</p><div class="row"><button class="btn sm" data-a="potinfo">What the pot pays tonight</button></div>`, ok: 'Close' });
  }
  const NTHS = ['', '1st', '2nd', '3rd', '4th'], trk = k => `<b style="color:${X.tracks[k].color}">${X.tracks[k].icon} ${X.tracks[k].name}</b>`;
  // the table a seat is decided by: every leader in line, first place on top. by: what decided it, marked on the winner.
  // A tie-breaker's column only shows when it had to break a tie
  function seatTable(cz, rows, by) {
    const d = X.czars[cz], T = d.not || d.only, fit = rows.filter(r => r.ok && !r.holds), same = (L, k) => L.filter(r => r[k] === L[0][k]), splits = (L, k) => L.length > 1 && same(L, k).length < L.length;
    let tied = fit.length ? same(fit, 'seats') : []; const X2 = [];
    for (const [k, h, sm] of [['near', '★ Steps', 'closest, if tied'], ['total', 'Standing', 'least, if tied']]) if (splits(tied, k)) { X2.push([k, h, sm, tied]); tied = same(tied, k); }
    // level on a colour with the lowest (or highest): only one of them counts as it, the first in the order drawn at the start
    const even = Object.fromEntries(T.map(([w, k]) => { const v = rows.map(r => r.tr[k]), x = w === 'high' ? Math.max(...v) : Math.min(...v), L = rows.filter(r => r.tr[k] === x); return [k, L.length > 1 ? L : []]; })), ord = rows.filter(r => (tied.length > 1 && tied.indexOf(r) >= 0) || T.some(([, k]) => even[k].indexOf(r) >= 0));
    if (ord.length) X2.push(['order', 'Order', 'if tied: earliest', ord]);
    const val = (r, k) => k === 'order' ? NTHS[U.st.prio.indexOf(r.s) + 1] : r[k], mark = (r, k) => r === rows[0] && by === k ? 'by' : ''; let n = 0;
    const trC = (r, [w, k]) => {
const hit = r.hit.indexOf(k) >= 0, tie = even[k].indexOf(r) >= 0;
      return `<td class="${d.not ? (hit ? 'no' : 'yes') : hit ? 'yes' : ''}">${r.tr[k]}${d.not ? (hit ? ' ✗' : ' ✓') : hit ? ' ✓' : ''}${tie ? '<small>tied</small>' : ''}</td>`;
    };
    return `<table class="seatt"><tr><th></th><th></th>${T.map(([w, k]) => `<th>${trk(k)}<small>${w === 'high' ? 'highest' : 'lowest'} ${d.not ? 'is out' : 'gets in'}</small></th>`).join('')}<th>Seats<small>others held, fewest first</small></th>${X2.map(([, h, sm]) => `<th>${h}<small>${sm}</small></th>`).join('')}</tr>${rows.map(r => `<tr class="${r.ok || r.holds ? 'in' : 'out'}${r.s === me() ? ' me' : ''}"><td class="pl1 ${mark(r, 'only')}">${r.holds ? 'has it' : r.bar ? 'must wait' : r.ok ? NTHS[++n] : 'out'}</td><td>${whoS(r.s)}</td>${T.map(q => trC(r, q)).join('')}<td class="${mark(r, 'seats')}">${r.seats}</td>${X2.map(([k, , , L]) => `<td class="${mark(r, k)}">${L.indexOf(r) >= 0 ? val(r, k) : ''}</td>`).join('')}</tr>`).join('')}</table>`;
  }
  // what you have to do for a seat, as a list to tick off: fit, be first in line, and the seat has to open
  function seatTodo(cz) {
    const st = U.st, d = X.czars[cz], p = CG.seatPlan(st, cz, me()), h = st.cz[cz], ln = (ok, t) => `<div class="pl ${ok ? 'yes' : 'no'}"><i>${ok === 3 ? '→' : ok === 2 ? '⏳' : ok ? '✓' : '✗'}</i><span>${t}</span></div>`;
    if (p.holds) return ln(2, `It is yours until ${d.lose ? `${esc(d.lose)}, or ` : ''}you lose it by ${esc(Tl.slip(cz))}`);
    const get = p.need.map(x => `${x.dir === 'up' ? 'Gain' : 'Lose'} <b>${x.n}</b> ${trk(x.k)}`).join(', and '), f = p.first, F = f ? whoS(f.s) : '';
    const why = f && { seats: `${F} has fewer seats (${f.seats}, you ${p.me.seats})`, near: `${F} stand${f.s === me() ? '' : 's'} closer to the President (${f.near} steps, you ${p.me.near})`, total: `${F} has less standing in all (${f.total}, you ${p.me.total})`, order: `${F} comes first in the seat order` }[p.by];
    return (p.bar ? ln(0, 'You just lost it: wait a round') : '') + (p.need.length ? ln(0, `${get} ${whyB(['gain'])}`) : p.bar ? '' : ln(1, 'You fit')) + (f ? ln(0, `${p.need.length || p.bar ? 'Then you are' : 'You are'} ${NTHS[p.place]} in line: ${why}`) : ln(p.need.length || p.bar ? 3 : 1, `${p.need.length || p.bar ? 'Then you are' : 'You are'} first in line`))
      + ln(2, h ? `It opens when ${d.lose ? `${esc(d.lose)}, or when ` : ''}${whoS(h)} loses it by ${esc(Tl.slip(cz))}` : 'It is empty: it goes to the first in line next round');
  }
  function czarSheet(cz) {
    const st = U.st, d = X.czars[cz], s = st.cz[cz], w = (st.czWhy || {})[cz], nx = X.game.elections.find(r => r > st.round), was = w && (w.s === s || !s) ? w : null;
    const head = `<h2>${d.icon} ${esc(d.name)}</h2><p>${s ? whoS(s) : 'Nobody'}${was ? ` <span class="small muted">since round ${was.r}${was.tbl ? '' : `: ${esc(was.why)}`}</span>` : ''}</p><p class="small">${esc(d.does)}</p>`, all = '<button class="btn sm" data-a="seats">All seats</button>';
    if (cz === 'president') { const p = st.pres, c = p && st.col[p.cid]; modal({ dismiss: 1, html: `<h2>★ ${esc(Tl.jim(st))}</h2>${c ? `<div class="woke">${faceSvg(c, X.tracks[c.loyal].color)}<div>${sideH(c)}<br><span class="small">from ${colonyOf(s)}, since round ${p.r}</span></div></div>` : ''}<p class="small">${s === you() ? 'You do' : `${whoS(s)} does`} the President's jobs. ${esc(d.does)}</p>${st.vote ? `<h3>The vote in round ${st.vote.r} ${whyB(['vote'])} ${all}</h3>${ladder(st.vote)}` : all}<p class="small">${nx ? `Next vote: round ${nx}.` : 'There are no more votes.'}</p>`, ok: 'Close' }); return; }
    modal({ dismiss: 1, html: `${head}<h3>Who is in line ${whyB(['getseat'])} ${all}</h3>${seatTable(cz, CG.seatRank(st, cz, 1))}<h3>${s === me() ? 'How you keep it' : 'How you get it'} ${whyB(['loseseat'])}</h3><div class="plan">${seatTodo(cz)}</div>${was && was.tbl ? `<details class="book"><summary>Why ${was.s === me() ? 'you' : esc(shortNm(was.s))} in round ${was.r}: ${esc(X.seatBy[was.by])}</summary>${seatTable(cz, was.tbl, was.by)}</details>` : ''}`, ok: 'Close' });
  }
  // every leader's place in line for every seat, in one table. A cell that is out says what it would take
  function seatsSheet() {
    const st = U.st, V = st.vote, best = s => (V ? V.rank.findIndex(id => V.run.find(c => c.cid === id).s === s) : -1), far = i => (i < 0 ? '—' : ['Won', 'Last 2', 'Last 4', 'Last 4'][i] || (i < 8 ? 'Last 8' : 'Out first'));
    const cell = (cz, s, L) => { if (cz === 'president') return `<td${st.cz[cz] === s ? ' class="yes"' : ''}>${st.cz[cz] === s ? '★' : ''}<small>${far(best(s))}</small></td>`; if (st.cz[cz] === s) return '<td class="yes">★</td>'; const p = CG.seatPlan(st, cz, s); return p.bar ? '<td class="no">must wait</td>' : p.need.length ? `<td class="no">${p.need.map(x => `<span style="white-space:nowrap;color:${X.tracks[x.k].color}">${x.dir === 'up' ? '+' : '−'}${x.n} ${X.tracks[x.k].icon}</span>`).join(' ')}</td>` : `<td>${NTHS[L.findIndex(r => r.s === s) + 1]}</td>`; };
    modal({ dismiss: 1, html: `<h2>Who is next for each seat</h2><table class="seatt seatg"><tr><th></th>${SEATS.map(s => `<th>${whoS(s)}</th>`).join('')}</tr>${X.CZ.map(cz => { const L = cz === 'president' ? [] : CG.seatRank(st, cz).filter(r => r.ok && st.cz[cz] !== r.s); return `<tr data-a="czinfo" data-cz="${cz}"><th>${X.czars[cz].icon} ${esc(X.czars[cz].name.replace('AI Systems ', ''))}</th>${SEATS.map(s => cell(cz, s, L)).join('')}</tr>`; }).join('')}</table><p class="small">★ has it. 1st gets it when it opens. A colour is what they must gain or lose first. President: how far their best person got in the last vote. Tap a seat to see why.</p>`, ok: 'Close' });
  }
  function renderLeft() {
    if (phone() || U.hush) return;
    $('meBox').innerHTML = meHtml(); $('threatBox').innerHTML = techBox(); $('czarBox').innerHTML = fcHtml() + roundNotes(); moreHint();
  }
  // a box with more in it than it shows says so
  function moreHint() { const l = $('left'), c = $('crew'), m = $('mbox'); m.classList.toggle('more', m.scrollHeight - m.clientHeight - m.scrollTop > 24); l.classList.toggle('more', l.scrollHeight - l.clientHeight - l.scrollTop > 12); c.classList.toggle('more', c.scrollWidth - c.clientWidth - c.scrollLeft > 12); for (const e of [$('pbody'), $('pbody').querySelector('.pscroll')]) if (e) e.classList.toggle('more', /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight - e.scrollTop > 24); }
  $('pbody').addEventListener('scroll', moreHint, { passive: true, capture: true });
  $('mbox').addEventListener('scroll', moreHint, { passive: true }); $('left').addEventListener('scroll', moreHint, { passive: true }); $('crew').addEventListener('scroll', moreHint, { passive: true });

  // ---------- the grid ----------
  function cellPx() { return $('grid').clientWidth / N; }
  function planCrew(b) {
    const st = U.st, s = st.step;
    if (s && s.k === 'commit' && s.who === me() && b.owner === me()) return Object.keys(U.plan).filter(c => U.plan[c] === 'b:' + b.iid);
    return b.crew || [];
  }
  function tileOut(b, crew) {
    const st = U.st, d = B[b.id];
    if (!crew.length) return '<span style="opacity:.75" title="idle: nobody works it, so it makes nothing">💤</span>';
    const y = CG.yieldOf(st, b, crew.length ? crew : [null], { spec: d.slots[0] }), out = [];
    for (const k of Object.keys(y.make)) if (y.make[k]) out.push(`<span>+${y.make[k]}${X.res[k].icon}</span>`);
    if (y.clean) out.push(`<span title="clears Aether">−${y.clean}Æ</span>`);
    if (y.aeth) out.push(`<span style="background:rgba(255,190,140,.75)" title="adds Aether to this corner">+${y.aeth}Æ</span>`);
    return out.join('') || (d.shield ? '<span>shield</span>' : '');
  }
  // a tile's upkeep: energy it burns a round when staffed (a Relay beside it cuts it)
  function upkTile(b, crew) { const u = CG.upkeepOf(U.st, b.owner, b); return u > 0 && crew.length ? `<span class="upk nu" title="upkeep: ${u} energy a round">ϟ−${u}</span>` : ''; }
  function renderGrid() {
    const st = U.st, s0 = me(), p = P(s0), c = cellPx(), step = st.step, mineStep = step && step.who === s0;
    const placing = mineStep && (step.k === 'build' || step.k === 'place') && U.bsel;
    const landable = mineStep && step.k === 'build' && p.plots > 0 ? CG.openable(st, s0) : [];
    let h = '';
    for (let i = 0; i < N * N; i++) {
      const x = i % N, y = Math.floor(i / N), open = p.open[i];
      const cls = open ? 'open' : landable.indexOf(i) >= 0 ? 'closed landable' : 'closed';
      h += `<div class="cell ${cls}" data-cell="${i}" style="left:${x * c}px;top:${y * c}px"></div>`;
    }
    // zones: lines, haze, and Aether labels
    h += `<div class="zline" style="left:${3 * c - 1}px;top:0;width:2px;height:${6 * c}px"></div><div class="zline" style="top:${3 * c - 1}px;left:0;height:2px;width:${6 * c}px"></div>`;
    for (let z = 0; z < 4; z++) {
      const a = st.zA[s0][z], zx = (z % 2) * 3 * c, zy = Math.floor(z / 2) * 3 * c;
      h += `<div class="haze" style="left:${zx}px;top:${zy}px;width:${3 * c}px;height:${3 * c}px;background:radial-gradient(ellipse at 50% 50%,rgba(243,140,70,${Math.min(0.55, a * 0.07)}),rgba(170,90,200,${Math.min(0.4, a * 0.045)}) 60%,transparent 85%)"></div>`;
      h += `<div class="zlab${a >= 6 ? ' poison' : ' nu'}" style="left:${zx + 4}px;top:${zy + 4}px" title="Aether in your ${zoneName(z)} corner. At 6 it turns poison: buildings there make 1 less. At ${X.choke} it chokes: they make nothing.">${nu('Æ' + a)}${a >= X.choke ? `✖${wo(' choking')}` : a >= 6 ? `☠${wo(' poison')}` : ''}</div>`;
    }
    // buildings
    for (const b of CG.blds(st, s0)) {
      const d = B[b.id], crew = planCrew(b), dark = CG.isDark(st, b), assigning = mineStep && step.k === 'commit';
      const pad = 3, fresh = U.fresh && U.fresh[b.iid];
      let chips = '';
      for (let i = 0; i < d.slots.length; i++) {
        const cid = crew[i], col = cid && st.col[cid];
        if (col) { const lc = kn(col) ? X.tracks[col.loyal].color : '#8a8a8a'; chips += `<i class="w" style="--c:${lc}" data-a="unc" data-cid="${cid}" title="${esc(col.name)}, ${esc(X.specs[col.spec].name)}${kn(col) ? ', loyal to ' + X.tracks[col.loyal].name + ': ' + esc((d.lines[col.loyal] || [''])[0]) : ', loyalty unknown'}">${X.specs[col.spec].icon}</i>`; }
        else chips += `<i class="e" title="Needs a ${esc(X.specs[d.slots[i]].name)}">${X.specs[d.slots[i]].icon}</i>`;
      }
      const shield = d.shield ? ' shield' : '', idle = !crew.length && !dark ? ' idle' : '';
      const can = assigning && U.selC && crew.length < d.slots.length && !dark && crew.indexOf(U.selC) < 0, sc = can && st.col[U.selC];
      const drop = can ? ' drop' + (d.slots.indexOf(sc.spec) >= 0 ? ' fit' : '') : '', gives = can ? `<span class="gives">${tileOut(b, crew.concat(U.selC))}</span>` : '';
      h += `<div class="bt${dark ? ' dark' : ''}${idle}${drop}${fresh ? ' fresh' : ''}${U.selB === b.iid ? ' sel' : ''}${U.replacing === b.iid ? ' repl' : ''}${shield}${b.w > 1 ? ' wide' : ''}${b.h > 1 ? ' tall' : ''}" data-iid="${b.iid}" style="left:${b.x * c + pad}px;top:${b.y * c + pad}px;width:${b.w * c - 2 * pad}px;height:${b.h * c - 2 * pad}px;background:linear-gradient(160deg,${LINE_COL[d.line]},${shade(LINE_COL[d.line], d.tier)})">
        <span class="gl">${d.glyph}</span><span class="nm">${esc(d.short)}</span><span class="kind" title="Tier ${d.tier}${d.kind !== 'neutral' ? ', ' + d.kind : ''}">${'·'.repeat(d.tier)}${d.kind === 'heavy' ? '◉' : d.kind === 'clean' ? '❦' : ''}</span><span class="crew">${chips}</span><span class="out">${tileOut(b, crew)}${upkTile(b, crew)}</span>${gives}</div>`;
    }
    if (placing) {
      const pls = placementsNow(U.bsel);
      const can = {}; for (const pl of pls) for (const [x, y] of CG.cellsOf({ x: pl.x, y: pl.y, w: CG.dims(U.bsel, pl.rot)[0], h: CG.dims(U.bsel, pl.rot)[1] })) can[y * N + x] = 1;
      h = h.replace(/class="cell open" data-cell="(\d+)"/g, (m, i) => can[i] ? `class="cell open can" data-cell="${i}"` : m);
    }
    $('grid').innerHTML = h;
    const p0 = P(s0);
    if (phone()) { const d = U.sdelta || {}; $('gridHead').innerHTML = `<span class="gstash" data-a="stashinfo"><b>Stash</b> ${['metal', 'rare', 'art', 'goods', 'bps'].filter(k => k === 'metal' || stashShown(k) || d[k]).map(k => `<span class="mi${d[k] ? ' pulse' : ''}" title="${RESW[k]}">${resIco(k)}<b${k === 'metal' ? ' data-stash="metal"' : ''}>${stashShown(k)}</b>${d[k] ? `<small class="sd" style="color:${d[k] > 0 ? '#9be39b' : '#ff9a7a'}">${sgn(d[k])}</small>` : ''}</span>`).join('')}</span></span>`; }
    else $('gridHead').innerHTML = `<b>Colony</b><span class="nu" title="plots open">⊞${p0.open.filter(Boolean).length}/36${p0.plots ? ` <span style="color:#b9d98a">+${p0.plots}</span>` : ''}</span>`;
    drawGhost();
  }
  function shade(hex, tier) { const k = [0, 0.78, 0.62, 0.48][tier]; const n = parseInt(hex.slice(1), 16); const r = (n >> 16) * k, g = ((n >> 8) & 255) * k, b = (n & 255) * k; return `rgb(${r | 0},${g | 0},${b | 0})`; }
  function drawGhost() {
    const old = $('ghost'); if (old) old.remove();
    const st = U.st, step = st && st.step;
    if (!st || !U.bsel || !U.hover || !step || step.who !== me() || (step.k !== 'build' && step.k !== 'place')) { renderPreview(); return; }
    const pl = placeAt(U.hover);
    const c = cellPx(), [w, h] = CG.dims(U.bsel, pl ? pl.rot : U.rot), x = pl ? pl.x : U.hover % N, y = pl ? pl.y : Math.floor(U.hover / N);
    const g = document.createElement('div'); g.id = 'ghost'; g.className = 'pghost' + (pl ? '' : ' bad');
    g.style.cssText = `left:${x * c}px;top:${y * c}px;width:${w * c}px;height:${h * c}px`;
    // what this spot will do: its corner and Aether, the neighbours that boost or shield it
    if (pl && !phone()) { const ls = ghostLines(U.bsel, pl); g.innerHTML = `<div class="glab2${y + h > N - 2 && y >= 2 ? ' up' : ''}${x * c + 230 > N * c ? ' r' : ''}">${ls.map(l => `<div>${l}</div>`).join('')}</div>`; }
    $('grid').appendChild(g);
    renderPreview(pl); if (phone() && pl) panelTop(); // (on a phone the note about the plot heads the card, clear of the other plots)
  }
  // where the picked building can go: anywhere it fits, or, when replacing, over the old building's spot
  function placementsNow(bid) {
    if (!U.replacing) return CG.placements(U.st, me(), bid);
    const old = U.st.B[U.replacing]; if (!old) return [];
    const t = CG.clone(U.st); delete t.B[U.replacing];
    return CG.placements(t, me(), bid).filter(pl => CG.overlaps(old, bid, pl));
  }
  // the ghost's label: a few short lines on what this spot means
  function ghostLines(bid, pl) {
    const st = U.st, s0 = me(), d = B[bid], [w, h] = CG.dims(bid, pl.rot), fake = { x: pl.x, y: pl.y, w, h, id: bid, owner: s0 };
    const z = CG.bZone(fake), za = st.zA[s0][z], ae = d.aeth || (d.aethEvery ? 1 : 0), after = ae ? za + ae : d.clean ? Math.max(0, za - d.clean) : za;
    const out = [`<b>${ZS[z]} corner · Æ${za}${after !== za ? '→' + after : ''}</b>${after >= X.choke ? ' <span class="bad">choked: makes nothing</span>' : after >= 6 ? ' <span class="bad">poison: −1</span>' : ''}`];
    const nb = CG.blds(st, s0).filter(o => o.iid !== U.replacing && CG.adjacent(o, fake));
    if (nb.some(o => B[o.id].relay)) out.push(d.up > 0 ? '<span class="gd">beside the Relay: upkeep −1</span>' : '<span class="gd">beside the Relay: +1 food for it when a Dusk worker runs it</span>');
    if (!d.shield && nb.some(o => B[o.id].shield)) out.push('<span class="gd">⛉ the Vault keeps the Volcano from switching it off</span>');
    if (d.relay && nb.length) out.push(`<span class="gd">${nb.filter(o => B[o.id].up > 0).length} neighbour${nb.filter(o => B[o.id].up > 0).length === 1 ? '' : 's'} pay 1 less upkeep; a Dusk worker here makes +${nb.length} food</span>`);
    if (d.shield && nb.length) out.push(`<span class="gd">shields ${nb.length} neighbour${nb.length > 1 ? 's' : ''} from the Volcano</span>`);
    if (ae) out.push(`<span class="muted">+${ae} dirty air a round: it makes the Volcano bite harder</span>`);
    return out;
  }
  // the placement for the hovered cell: the building's top-left there in the current rotation, else nearby, else rotated
  function placeAt(cell) {
    const st = U.st, x = cell % N, y = Math.floor(cell / N), bid = U.bsel;
    const pls = placementsNow(bid);
    const tries = [];
    for (const rot of [U.rot, 1 - U.rot]) { const [w, h] = CG.dims(bid, rot); for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) tries.push({ x: x - dx, y: y - dy, rot }); }
    for (const t of tries) { const f = pls.find(p => p.x === t.x && p.y === t.y && p.rot === t.rot); if (f) return f; }
    return null;
  }

  // the preview: what the building will make there, its Aether, its upkeep, and the loyalty lines it can fire
  function previewHtml(bid, pl) {
    const st = U.st, s0 = me(), d = B[bid];
    let h = `<h4>${d.glyph} ${esc(d.name)} <small class="muted">T${d.tier} · ${d.size[0]}×${d.size[1]} · ${d.kind}</small></h4>`;
    const mk = Object.keys(d.make).map(k => `+${d.make[k]} ${X.res[k].short}`).join(', ');
    h += `<div class="l">Staffed by ${d.slots.map(s => X.specs[s].icon + ' ' + X.specs[s].name).join(' + ')}: <b>${mk || (d.clean ? 'clears ' + d.clean + ' Aether' : '—')}</b> a round${d.clean && mk ? `, clears ${d.clean} Aether` : ''}.</div>`;
    if (d.note) h += `<div class="l small muted">${esc(d.note)}</div>`;
    if (pl) {
      const fake = { x: pl.x, y: pl.y, w: CG.dims(bid, pl.rot)[0], h: CG.dims(bid, pl.rot)[1], id: bid, owner: s0 };
      const z = CG.bZone(fake), za = st.zA[s0][z], ae = d.aeth || (d.aethEvery ? 1 : 0);
      h += `<div class="l">Corner: <b>${zoneName(z)}</b>, Aether ${za}${ae ? ` → <b style="color:var(--aeth)">${za + ae}${za + ae >= X.choke ? ' (choked: it will make nothing!)' : za + ae >= 6 ? ' (poison!)' : ''}</b> a round` : d.clean ? ` → <b style="color:#9be39b">${Math.max(0, za - d.clean)}</b>` : ''}.</div>`;
      const nb = CG.blds(st, s0).filter(o => CG.adjacent(o, fake));
      const relay = nb.some(o => B[o.id].relay), vault = nb.some(o => B[o.id].shield);
      let up = d.up - (relay ? 1 : 0); if (d.relay) up = 0;
      h += `<div class="l">Upkeep: <b>${Math.max(0, up)} energy</b> a round when staffed${relay ? ' (−1 beside a Relay)' : ''}.${vault || d.shield ? ' <span style="color:#a6e0a0">The Volcano can\'t switch it off.</span>' : ''}</div>`;
      if (d.relay && nb.length) h += `<div class="l" style="color:#a6e0a0">Next to ${nb.length} building${nb.length > 1 ? 's' : ''}: each pays 1 less upkeep.</div>`;
      if (d.shield && nb.length) h += `<div class="l" style="color:#a6e0a0">Shields ${nb.map(o => B[o.id].short).join(', ')} from the Volcano.</div>`;
    }
    const gain = [`+${d.tier} ${X.tracks.forge.name}`];
    if (d.kind === 'heavy') gain.push(`+1 ${X.tracks.zenith.name}, AI meter +1`); if (d.kind === 'clean') gain.push(`+1 ${X.tracks.verdant.name}, AI meter −1`);
    if (d.shield || d.train || d.hub) gain.push(`+1 ${X.tracks.forge.name} (defences)`);
    h += `<div class="l">Building it: ${gain.join('; ')}.</div>`;
    const mine = CG.awake(st, s0);
    h += `<table class="lineTbl"><tr><td colspan="2" class="tiny muted">Each worker fires the line of the faction they are loyal to:</td></tr>${TR.map(k => { const who = mine.filter(c => kn(c) && c.loyal === k && d.slots.indexOf(c.spec) >= 0).map(c => c.name); return `<tr class="${who.length ? 'fire' : ''}"><td style="color:${X.tracks[k].color}">${X.tracks[k].icon} ${X.tracks[k].name}</td><td>${esc(d.lines[k][0])}${who.length ? `<br><span class="tiny" style="color:#f0dfb0">yours: ${esc(who.slice(0, 4).join(', '))}</span>` : ''}</td></tr>`; }).join('')}</table>`;
    return h;
  }
  function renderPreview(pl) {
    const el = $('prev'); if (!el) return;
    if (!U.bsel) { el.style.display = 'none'; return; }
    el.style.display = ''; el.innerHTML = (phone() && pl ? `<div class="gnote"><b>Tap it again to build here.</b>${ghostLines(U.bsel, pl).map(l => `<div>${l}</div>`).join('')}</div>` : '') + chartHtml(U.bsel, null, pl) + (phone() && pl ? '' : pl ? `<div class="tiny muted" style="margin-top:4px">${U.touch ? 'Tap again to build.' : 'Click to build.'}</div>` : `<div class="tiny muted" style="margin-top:4px">${phone() ? 'Tap' : 'Point at'} a lit plot.</div>`);
  }

  // grid pointer handling
  const gridEl = $('grid');
  function cellFrom(e) { const r = gridEl.getBoundingClientRect(), c = r.width / N; const x = Math.floor((e.clientX - r.left) / c), y = Math.floor((e.clientY - r.top) / c); return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : null; }
  gridEl.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; U.touch = false; const c = cellFrom(e); if (c !== U.hover) { U.hover = c; if (U.bsel) drawGhost(); } });
  gridEl.addEventListener('pointerleave', () => { if (U.touch) return; U.hover = null; if (U.bsel) drawGhost(); });
  gridEl.addEventListener('click', e => {
    const st = U.st; if (!st) return;
    const step = st.step, mineStep = step && step.who === me(), cell = cellFrom(e);
    const chip = e.target.closest('[data-a="unc"]'), tile = e.target.closest('[data-iid]');
    if (mineStep && step.k === 'commit') {
      if (chip) { if ((step.forced || {})[chip.dataset.cid]) return; U.plan[chip.dataset.cid] = 'rest'; Snd.play('tap'); render(); return; }
      if (tile) return assignToBuilding(tile.dataset.iid);
    }
    if (mineStep && (step.k === 'build' || step.k === 'place')) {
      if (cell != null && step.k === 'build' && !P(me()).open[cell]) { if (P(me()).plots > 0) { if (act({ type: 'open', cell })) { Snd.play('land'); } } else caption('No land to open. Missions to new ground and the President\'s grant bring plots.'); return; }
      if (U.bsel && cell != null) {
        const touch = e.pointerType === 'touch' || U.touch;
        if (touch && U.tap !== cell) { U.tap = cell; U.hover = cell; drawGhost(); return; }
        const pl = placeAt(cell);
        if (!pl) { caption('It doesn\'t fit there.', 'bad'); Snd.play('bad'); return; }
        const bid = U.bsel;
        const a = step.k === 'place' ? { type: 'place', bid, x: pl.x, y: pl.y, rot: pl.rot } : U.replacing ? { type: 'replace', iid: U.replacing, bid, x: pl.x, y: pl.y, rot: pl.rot, bp: true } : { type: 'build', bid, x: pl.x, y: pl.y, rot: pl.rot, bp: true };
        U.tap = null;
        if (act(a)) { Snd.play('build'); U.replacing = null; U.bsel = step.k === 'place' && U.st.step && U.st.step.k === 'place' ? U.st.step.need[0] : null; U.hover = null; render(); }
        return;
      }
    }
    if (tile) showCard('b', tile.dataset.iid);
  });
  gridEl.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') U.touch = true; });

  // ---------- drag a person: from the tray to a building or a lesson, from job to job, or back out ----------
  // Sideways still scrolls the tray (touch-action: pan-x); a tap still picks them, then tap where they go.
  const dropAt = (x, y) => { const el = document.elementFromPoint(x, y); if (!el) return null; const b = el.closest('.bt[data-iid]'), m = el.closest('[data-a="train"][data-spec]'), t = el.closest('[data-a="trip"][data-mid]'); return b ? { el: b, iid: b.dataset.iid } : t ? { el: t, mid: t.dataset.mid } : m ? { el: m, spec: m.dataset.spec } : { el: null }; };
  function dragEnd(e, off) {
    const d = U.drag; if (!d || (e && e.pointerId !== d.id)) return; U.drag = null;
    if (!d.on) return;
    d.gh.remove(); document.body.classList.remove('dragging'); U.noClick = Date.now();
    for (const x of document.querySelectorAll('.over')) x.classList.remove('over');
    if (off || !assigningNow()) { U.selC = null; render(); return; }
    const t = dropAt(e.clientX, e.clientY) || {}, was = U.plan[d.cid]; U.selC = d.cid;
    if (t.iid && was !== 'b:' + t.iid) assignToBuilding(t.iid);
    else if (t.mid) { if (was !== 'm:' + t.mid) assignToTrip(t.mid); }
    else if (t.spec) { if (!new RegExp('^t:[^:]+:' + t.spec + '$').test(was || '')) assignToLesson(t.spec); }
    else if (!t.iid && !t.mid && was && was !== 'rest') { U.plan[d.cid] = 'rest'; Snd.play('tap'); }
    U.selC = null; render();
  }
  document.addEventListener('pointerdown', e => {
    if (U.drag || e.button > 0 || !U.st || !assigningNow() || U.modal) return;
    const el = e.target.closest('.tray .cc, .bt .crew .w, .who .w'), cid = el && el.dataset.cid, c = cid && U.st.col[cid];
    if (!c || c.owner !== me() || !CG.canWork(U.st, c) || (U.st.step.forced || {})[cid]) return;
    U.drag = { id: e.pointerId, cid, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
  });
  document.addEventListener('pointermove', e => {
    const d = U.drag; if (!d || e.pointerId !== d.id) return;
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
      d.on = 1; U.selC = d.cid; const c = U.st.col[d.cid];
      try { document.body.setPointerCapture(d.id); } catch (err) { /* gone already */ }
      d.gh = document.createElement('div'); d.gh.id = 'dragp'; d.gh.innerHTML = faceSvg(c, kn(c) ? X.tracks[c.loyal].color : '#7f8b92') + `<b>${esc(c.name.split(' ')[0])}</b>`; document.body.appendChild(d.gh);
      document.body.classList.add('dragging'); renderGrid();
    }
    d.gh.style.transform = `translate(${e.clientX / (U.z || 1)}px,${e.clientY / (U.z || 1)}px)`;
    const t = dropAt(e.clientX, e.clientY), at = t && t.el; if (at !== d.at) { if (d.at) d.at.classList.remove('over'); if (at) at.classList.add('over'); d.at = at; }
  });
  document.addEventListener('pointerup', e => dragEnd(e)); document.addEventListener('pointercancel', e => dragEnd(e, 1));
  document.addEventListener('click', e => { if (U.noClick && Date.now() - U.noClick < 350) { U.noClick = 0; e.stopPropagation(); e.preventDefault(); } }, true);

  // ---------- the crew ----------
  function jobLabel(c) {
    const st = U.st;
    if (c.state === 'away') return 'Below';
    if (c.quar && c.quar >= st.round) return 'Quarantined';
    if (c.health < 2) return `Hurt→r${c.healAt}`;
    if (c.rest >= st.round) return 'Resting';
    const j = assigningNow() ? U.plan[c.id] : c.job;
    if (!j || j === 'rest') return 'Free';
    if (/^b:/.test(j)) { const b = st.B[j.slice(2)]; return b ? '⌂' + B[b.id].short : 'Free'; }
    if (/^t:/.test(j)) { const sp = j.split(':')[2]; return (c.spec === sp ? '▲' : '✎') + X.specs[sp].name; }
    if (/^m:/.test(j)) { const m = CG.mdef(j.slice(2)); return '→' + (m.loc ? X.locs[m.loc].name : m.name.split(/[ :]/).filter(w => w.length > 3)[0]); }
    return 'Free';
  }
  const assigningNow = () => { const s = U.st.step; return s && s.k === 'commit' && s.who === me(); };
  const kn = c => CG.knows(U.st, c, me());
  // a little person: the same face every time you meet them. Their coat is their side's colour (grey: not known)
  function faceSvg(c, col) {
    let h = 7; for (const x of c.id + c.name) h = (h * 31 + x.charCodeAt(0)) >>> 0;
    const skin = ['#f3cfae', '#e2ab7f', '#c68863', '#96613f', '#6d4530'][h % 5], hair = ['#2a1d16', '#59371f', '#a86a2e', '#d9b45e', '#8b8b90', '#7a2f22'][(h >>> 3) % 6], st = (h >>> 6) % 4;
    const top = ['M9 13 Q9 4 16 4 Q23 4 23 13 Q20 9 16 9 Q12 9 9 13Z', 'M8 19 Q7 4 16 4 Q25 4 24 19 L22 19 Q23 10 16 9 Q9 10 10 19Z', 'M10 11 Q11 5 16 5 Q21 5 22 11 Q16 8 10 11Z M13 5 a3.4 3 0 1 1 6 0Z', 'M9 12 L11 4 L14 7 L16 3 L18 7 L21 4 L23 12 Q16 8 9 12Z'][st];
    return `<svg class="pf" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 32 Q4 22 16 22 Q28 22 28 32Z" fill="${col}"/><rect x="13" y="18" width="6" height="6" fill="${skin}"/><ellipse cx="16" cy="13.5" rx="6.4" ry="7.4" fill="${skin}"/><path d="${top}" fill="${hair}"/><circle cx="13.6" cy="14" r="1" fill="#1b1512"/><circle cx="18.4" cy="14" r="1" fill="#1b1512"/><path d="M13.8 17.6 Q16 19 18.2 17.6" stroke="#5a2c20" stroke-width=".9" fill="none"/></svg>`;
  }
  const pipsH = n => `<span class="pips">${'●'.repeat(n)}${'○'.repeat(Math.max(0, 3 - n))}</span>`;
  const sideH = (c, ic) => kn(c) ? `<span class="side" title="${X.tracks[c.loyal].name}" style="background:${X.tracks[c.loyal].color}">${X.tracks[c.loyal].icon}${ic ? '' : ' ' + X.tracks[c.loyal].name}</span>` : '<span class="side none">side unknown</span>';
  // The shape of somebody's beliefs, on a compass of four: each corner sits as far out as that belief is strong, so a
  // wide shape is an extreme person and a small one is moderate. The dot is the middle of the shape, in the colour of the
  // side it has drifted to. big: rings, names and glow; was: their beliefs before, and the shape morphs from there
  const BEL = { at: {}, R: 40, arms: [] }; { const [v, h] = X.beliefs.axes; BEL.at = { [v[0]]: [0, -1], [v[1]]: [0, 1], [h[0]]: [1, 0], [h[1]]: [-1, 0] }; BEL.arms = [v[0], h[0], v[1], h[1]]; }
  const belPt = (b, r) => BEL.arms.map(k => BEL.at[k].map(q => (q * (r * .2 + b[k] * r * .8 / X.beliefs.max)).toFixed(1)).join(',')).join(' ');
  const belMid = (b, r) => { const [y, x] = CG.centroid(b); return [x * r * .8 / X.beliefs.max, -y * r * .8 / X.beliefs.max]; };
  let belN = 0;
  function belSvg(c, big, was) {
    const b = c.raw || CG.bel(U.st, c), col = c.col || X.tracks[c.loyal].color, R = BEL.R;
    if (!big) { const m = belMid(b, 34); return `<svg class="bel" viewBox="-36 -36 72 72" aria-hidden="true">${BEL.arms.map(k => `<line x2="${BEL.at[k][0] * 33}" y2="${BEL.at[k][1] * 33}" stroke="${X.tracks[k].color}" stroke-width="4"/>`).join('')}<polygon points="${belPt(b, 34)}" fill="#59dcff" fill-opacity=".55" stroke="#aef0ff" stroke-width="3"/><circle cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="8" fill="${col}" stroke="#fff" stroke-width="3"/></svg>`; }
    const id = 'bl' + (++belN), P1 = belPt(b, R), P0 = was ? belPt(was, R) : BEL.arms.map(() => '0,0').join(' '), m = belMid(b, R), m0 = was ? belMid(was, R) : [0, 0], d = big === 2 ? '1.6s' : '.9s';
    const an = (a, x, y) => `<animate attributeName="${a}" from="${x}" to="${y}" dur="${d}" calcMode="spline" keyTimes="0;1" keySplines=".2 .8 .2 1" fill="freeze"/>`;
    const dia = r => `M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`, lead = BEL.arms.filter(k => b[k] >= X.beliefs.hard);
    return `<svg class="bel big" viewBox="-62 -58 124 116" role="img" aria-label="${esc(BEL.arms.map(k => `${X.tracks[k].name} ${b[k]}`).join(', '))}"><defs>
      <radialGradient id="${id}g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${R}"><stop offset="0" stop-color="#e8fdff" stop-opacity=".85"/><stop offset=".45" stop-color="#4fd2ff" stop-opacity=".55"/><stop offset="1" stop-color="#1b6dff" stop-opacity=".7"/></radialGradient>
      <radialGradient id="${id}b"><stop offset="0" stop-color="#123047"/><stop offset="1" stop-color="#0a141d" stop-opacity="0"/></radialGradient>
      <filter id="${id}f" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3"/></filter></defs>
      <circle r="57" fill="url(#${id}b)"/>${[.2, .4, .6, .8, 1].map(q => `<path d="${dia(R * q)}" fill="none" stroke="${q === .6 ? '#f0dfb0' : '#3d5a6b'}" stroke-width="${q === .6 ? .9 : .5}"${q === .6 ? ' stroke-dasharray="2.5 2"' : ''}/>`).join('')}
      ${BEL.arms.map(k => `<line x2="${BEL.at[k][0] * R}" y2="${BEL.at[k][1] * R}" stroke="${X.tracks[k].color}" stroke-width="1.6" stroke-linecap="round"/>`).join('')}
      <polygon class="glow" points="${P1}" fill="#35c3ff" filter="url(#${id}f)" opacity=".75">${an('points', P0, P1)}</polygon>
      ${was ? `<polygon points="${P0}" fill="none" stroke="#9fb6c4" stroke-width=".8" stroke-dasharray="2 2"/>` : ''}
      <polygon points="${P1}" fill="url(#${id}g)" stroke="#c9f6ff" stroke-width="1.4" stroke-linejoin="round">${an('points', P0, P1)}</polygon>
      ${BEL.arms.map(k => `<line x2="${BEL.at[k][0] * R}" y2="${BEL.at[k][1] * R}" stroke="#fff" stroke-opacity=".18" stroke-width=".7"/>`).join('')}
      ${lead.map(k => { const q = R * .2 + b[k] * R * .8 / X.beliefs.max; return `<circle class="spark" cx="${BEL.at[k][0] * q}" cy="${BEL.at[k][1] * q}" r="2.6" fill="#fff" stroke="${X.tracks[k].color}" stroke-width="1.4"/>`; }).join('')}
      <line x1="${m0[0].toFixed(1)}" y1="${m0[1].toFixed(1)}" x2="${m[0].toFixed(1)}" y2="${m[1].toFixed(1)}" stroke="#fff" stroke-width="1" stroke-dasharray="1.5 1.5"/>
      <circle class="ping" cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="4" fill="none" stroke="${col}" stroke-width="1.2"/>
      <circle cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="4.2" fill="${col}" stroke="#fff" stroke-width="1.6">${an('cx', m0[0].toFixed(1), m[0].toFixed(1))}${an('cy', m0[1].toFixed(1), m[1].toFixed(1))}</circle>
      ${BEL.arms.map(k => `<text x="${BEL.at[k][0] * 52}" y="${BEL.at[k][1] * 49.5}" fill="${X.tracks[k].color}" font-size="10" font-weight="800" text-anchor="middle" dominant-baseline="central">${X.tracks[k].icon}${b[k]}</text>`).join('')}</svg>`;
  }
  // a leader's place on the compass, and how far it is from yours, for when you pick who gets hurt
  const ownH = id => { const c = U.st.col[id]; return kn(c) && c.loyal === CG.sideOf(U.st, me()) ? 1 : 0; }; // somebody of your own side
  const colonyOf = s => s === you() ? '<b>your colony</b>' : `<b style="color:${seatCol(s)}">${esc(P(s).name)}'s</b> colony`;
  const safeH = () => { const f = CG.safeFrom(U.st, me()); return `<div class="wrow"><span><b style="color:${seatCol(f)}">${esc(P(f).name)}</b> is safe: closest to you</span>${whyB(['safe'])}</div>`; };
  const standH = s => { const d = CG.apart(U.st, me(), s, me()); return `<span class="stand d${d}" data-a="ldrs" title="Where they stand: tap to compare">${belSvg({ raw: CG.leaderBel(U.st, s, me()), col: seatCol(s) })}${Tl.apart(U.st, me(), s)}</span>`; };
  // the shortest tag of three letters or more that tells each of these people apart
  function tagsOf(ids) {
    const n = {}, f = id => (U.st.col[id] || { name: '?' }).name.split(' ')[0]; for (const id of ids) { const a = f(id); let k = 3; while (k < a.length && ids.some(o => o !== id && f(o) !== a && f(o).slice(0, k) === a.slice(0, k))) k++; n[id] = a.slice(0, k); } return n;
  }
  // dots that would lie on each other step aside
  const aside = (used, x0, y0, d) => { let x = x0, y = y0; for (let i = 1; i < 60 && used.some(q => Math.hypot(q[0] - x, q[1] - y) < d); i++) { x = x0 + i * Math.cos(i * 2.4); y = y0 + i * Math.sin(i * 2.4); } used.push([x, y]); return [x, y]; };
  function leadersMap() {
    const st = U.st, R = 100, u = SEATS.map(s => ({ s, b: CG.leaderBel(st, s, me()) })), sc = 78 / Math.max(.6, ...u.map(x => Math.hypot(...CG.centroid(x.b))));
    const at = u.map(x => { const [y, z] = CG.centroid(x.b); return Object.assign(x, { x: z * sc, y: -y * sc }); }), m = at.find(x => x.s === me()); { let ly = -999; for (const x of at.slice().sort((a, b) => a.y - b.y)) ly = x.ly = Math.max(x.y, ly + 13); } // names never on top of each other
    modal({ dismiss: 1, html: `<h2>Where the leaders stand</h2>${compass(at.filter(x => x !== m).map(x => `<line x1="${m.x.toFixed(1)}" y1="${m.y.toFixed(1)}" x2="${x.x.toFixed(1)}" y2="${x.y.toFixed(1)}" stroke="${seatCol(x.s)}" stroke-dasharray="3 3" stroke-opacity=".6"/>`).join('') + at.map(x => `<circle cx="${x.x.toFixed(1)}" cy="${x.y.toFixed(1)}" r="${x === m ? 10 : 8}" fill="${seatCol(x.s)}" stroke="#fff" stroke-width="${x === m ? 3 : 1}"/><text x="${(x.x + (x.x > 20 ? -14 : 14)).toFixed(1)}" y="${x.ly.toFixed(1)}" font-size="10" font-weight="800" fill="#fff" stroke="#0a141d" stroke-width="3" paint-order="stroke" text-anchor="${x.x > 20 ? 'end' : 'start'}" dominant-baseline="central">${esc(x === m ? 'You' : shortNm(x.s))}</text>`).join(''))}
      <p class="small">Steps from you: ${SEATS.filter(s => s !== me()).sort((a, b) => CG.gap(st, me(), a, me()) - CG.gap(st, me(), b, me())).map(s => `${whoS(s)} ${Tl.apart(st, me(), s)}`).join(' · ')}</p><p>You can't hurt <b style="color:${seatCol(CG.safeFrom(st, me()))}">${esc(P(CG.safeFrom(st, me())).name)}</b>, the closest to you. ${(l => l.length ? `${l.map(whoS).join(' and ')} can't hurt you.` : 'All of them can hurt you: nobody has you closest.')(SEATS.filter(s => s !== me() && CG.safeFrom(st, s) === me()))}</p><p>You are on the ${trk(CG.sideOf(st, me()))} side. Hurt a ${X.tracks[CG.sideOf(st, me())].name} person, and they turn to ${trk(CG.OPP[CG.sideOf(st, me())])}.</p><div class="wrow"><span>Why does it matter?</span>${whyB(['apart'])}</div>`, ok: 'Close' });
  }
  function compass(inner) {
    const w = (a, k) => `<path d="M0 0L${100 * Math.cos(a - Math.PI / 4)} ${100 * Math.sin(a - Math.PI / 4)}A100 100 0 0 1 ${100 * Math.cos(a + Math.PI / 4)} ${100 * Math.sin(a + Math.PI / 4)}Z" fill="${X.tracks[k].color}" fill-opacity=".16" stroke="#0a141d"/>`;
    return `<svg class="belmap" viewBox="-118 -116 236 232">${BEL.arms.map((k, i) => w(-Math.PI / 2 + i * Math.PI / 2, k)).join('')}${[33, 66, 100].map(r => `<circle r="${r}" fill="none" stroke="#3d5a6b" stroke-width=".6"/>`).join('')}<path d="M0 -100V100M-100 0H100" stroke="#8fb2c4" stroke-width=".8" stroke-opacity=".7"/><path d="M-70.7 -70.7L70.7 70.7M-70.7 70.7L70.7 -70.7" stroke="#8fb2c4" stroke-width=".9" stroke-opacity=".75" stroke-dasharray="4 4"/>${inner}${BEL.arms.map(k => `<text x="${BEL.at[k][0] * 109}" y="${BEL.at[k][1] * 108}" fill="${X.tracks[k].color}" font-size="13" text-anchor="middle" dominant-baseline="central">${X.tracks[k].icon}</text>`).join('')}</svg>`;
  }
  // everyone of yours on one compass: a dot each, where the middle of their shape is
  function belMap() {
    const st = U.st, cs = CG.awake(st, me()).filter(kn), R = 88, used = [], sides = TR.map(k => [k, cs.filter(c => c.loyal === k).length]).filter(x => x[1]), tg = tagsOf(cs.map(c => c.id));
    const dots = cs.map(c => { let [x, y] = belMid(CG.bel(st, c), R * 3.6); for (let i = 0; i < 24 && used.some(u => Math.hypot(u[0] - x, u[1] - y) < 19); i++) { const a = i * 2.4; x += Math.cos(a) * 5; y += Math.sin(a) * 5; } used.push([x, y]); return `<g data-a="bel" data-cid="${c.id}" style="cursor:pointer"><title>${esc(c.name)}</title><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.5" fill="${X.tracks[c.loyal].color}" stroke="${CG.hard(st, c) ? '#f0dfb0' : '#fff'}" stroke-width="${CG.hard(st, c) ? 2.6 : 1.2}"/><text x="${x.toFixed(1)}" y="${(y + .5).toFixed(1)}" font-size="7" font-weight="800" fill="#10161a" text-anchor="middle" dominant-baseline="central">${esc(tg[c.id])}</text></g>`; }).join('');
    modal({ dismiss: 1, html: `<h2>What your people believe</h2>${compass(dots)}
      <p class="small">${sides.map(([k, n]) => `<b style="color:${X.tracks[k].color}">${n} ${X.tracks[k].name}</b>`).join(' · ')}. Far out means strong beliefs. A gold ring: mind made up. Tap a person.</p>`, ok: 'Close' });
  }
  const zealH = c => CG.set(U.st, c).map(k => `<span class="zeal">🔒 ${X.tracks[k].name}</span>`).join(' ');
  const nearH = c => { const n = Tl.mind(U.st, c).near; return n.length ? `<i class="nearz" title="${esc(Tl.mind(U.st, c).t)}" style="--k:${X.tracks[n[0]].color}" data-i="⚠${X.tracks[n[0]].icon}"></i>` : ''; };
  // everything about what one of your people believes, and who could move them
  function beliefSheet(cid) {
    const st = U.st, c = st.col[cid]; if (!c || !kn(c)) return;
    const pals = Object.keys(c.pals || {}).filter(x => st.col[x] && st.col[x].state === 'awake' && CG.friends(c, { id: x })).map(x => st.col[x]);
    const last = (c.hist || []).slice(-3).reverse(), f = k => `<b style="color:${X.tracks[k].color}">${X.tracks[k].name}</b>`;
    modal({ dismiss: 1, html: `<h2>${esc(c.name)}</h2><div class="belbox">${belSvg(c, 1)}<div>${zealH(c) || sideH(c)}<p class="small${Tl.mind(st, c).near.length ? ' warnz' : ''}">${esc(Tl.mind(st, c).t)}</p><p class="small">${!st.vote ? 'Nobody has run for President yet' : 'Of those who ran last, closest to '}${!st.vote ? '' : Tl.closest(st, me(), c).slice(0, 2).map((x, i) => `<b style="color:${seatCol(x.s)}">${esc(x.name)}</b>`).join(', then ') || 'nobody: they all stand across from them'}</p><p class="small muted">The wider the shape, the stronger they believe. The dot is its middle: the closest line is their side.</p></div></div>
      ${pals.length ? `<p class="small">Friends: ${pals.map(x => `${esc(x.name.split(' ')[0])}${kn(x) ? ` <span style="color:${X.tracks[x.loyal].color}">${X.tracks[x.loyal].icon}</span>` : ''}`).join(', ')}</p>` : ''}${last.length ? `<h3>What moved them</h3>${last.map(h => `<p class="small">Round ${h.r}: +${h.n} ${f(h.k)}, ${esc(h.why)}${h.from !== h.to ? `. <b>Changed sides</b>, ${f(h.from)} → ${f(h.to)}` : ''}</p>`).join('')}` : ''}<div class="wrow"><span>Why are they ${X.tracks[c.loyal].name}?</span>${whyB(['person', cid])}</div>`, ok: 'Close' });
  }
  // one of your people: face, name, job and strength, whose side they are on, and where they are going
  function crewCard(c) {
    const lc = kn(c) ? X.tracks[c.loyal].color : '#6d6a62', can = CG.canWork(U.st, c), jl = jobLabel(c), as = assigningNow(), full = as || phone(), at = as && tripAt(), sn = at && can ? CG.strength(U.st, c, at) : 0;
    const tr = c.tk && c.trait !== 'none' ? X.traits[c.trait].name : '';
    return `<button class="cc${U.selC === c.id ? ' sel' : ''}${can ? '' : ' off'}${as && can ? jl !== 'Free' ? ' busy' : ' free' : ''}" data-a="selc" data-cid="${c.id}" style="--c:${lc}" title="${esc(c.name)}: ${esc(X.specs[c.spec].name)}, strength ${c.skill}${tr ? '. ' + esc(tr) + ': ' + esc(X.traits[c.trait].text) : ''}">${c.health < 2 ? '<span class="hp">♥ hurt</span>' : c.woke === U.st.round && U.st.round ? '<span class="newb">new</span>' : ''}${faceSvg(c, lc)}<b>${esc(c.name.split(' ')[0])}${tr ? ' <i title="' + esc(X.traits[c.trait].text) + '">✱</i>' : ''}${swayH(c)}</b><span class="sp">${X.specs[c.spec].icon}${full ? ' ' + X.specs[c.spec].name : ''}</span>${pipsH(c.skill)}${sn ? `<i class="str s${sn} at${sn >= X.strength.right ? '' : ' nu'}" title="counts ${sn} at ${placeN(at)}">${nu(sn)}${wo(sn >= X.strength.right ? '★' : '')}</i>` : ''}${kn(c) ? `<span class="belb" data-a="bel" data-cid="${c.id}" title="What ${esc(c.name.split(' ')[0])} believes">${belSvg(c)}</span>` : ''}${kn(c) ? nearH(c) : ''}${sideH(c, !full)}<span class="job">${jl === 'Free' ? as ? 'free' : '&nbsp;' : full ? esc(jl) : esc(jl.replace(/^([⌂→]).*/, '$1'))}</span></button>`;
  }
  // while you plan: who this trip would pull where, if it works
  function swayH(c) {
    if (!assigningNow() || !U.plan[c.id] || !kn(c)) return '';
    const w = Tl.sway(U.st, me(), U.plan)[c.id]; if (!w || (w.k === c.loyal && !w.set)) return '';
    return `<span class="sway" style="color:${X.tracks[w.k].color}" title="If it works, ${esc(U.st.col[w.by].name.split(' ')[0])} pulls them toward ${X.tracks[w.k].name}${w.set ? ', for good' : w.flip ? ': they change sides' : ''}">${w.set ? '🔒' : w.flip ? '⇄' : '↗'}${X.tracks[w.k].icon}</span>`;
  }
  function crewList() { const sp = U.st.step, hid = sp && sp.k === 'wake' && sp.open && sp.who === me() ? sp.opts : [], fr = c => assigningNow() && U.plan[c.id] && U.plan[c.id] !== 'rest' ? 0 : 1; return CG.awake(U.st, me()).filter(c => hid.indexOf(c.id) < 0).concat(Object.values(U.st.col).filter(c => c.owner === me() && c.state === 'away')).sort((a, b) => (CG.canWork(U.st, b) - CG.canWork(U.st, a)) || fr(b) - fr(a) || (assigningNow() && tripAt() ? CG.strength(U.st, b, tripAt()) - CG.strength(U.st, a, tripAt()) : 0) || (a.id < b.id ? -1 : 1)); }
  function renderCrew() {
    if (phone()) return;
    const cs = crewList();
    const as = assigningNow(), free = as ? cs.filter(c => CG.canWork(U.st, c) && jobLabel(c) === 'Free').length : 0, el = $('crew'); el.classList.toggle('tray', !!as);
    el.innerHTML = `<div id="crewHead"><b>${as ? 'Send them' : 'Crew'}</b><span>${as ? `${free} free${tripAt() ? ': tap who goes to ' + placeN(tripAt()) : free ? ': drag them' : ''}` : cs.length}</span><button class="belbtn" data-a="belmap" title="What your people believe">◈ Beliefs</button></div>` + cs.map(crewCard).join('');
  }

  // ---------- rivals ----------
  function drawMini(cv, s, px) {
    const st = U.st, d = Math.min(2, G.devicePixelRatio || 1), W = px, c = W / N;
    cv.width = W * d; cv.height = W * d; const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    const p = P(s);
    for (let i = 0; i < N * N; i++) { const x = i % N, y = Math.floor(i / N); g.fillStyle = p.open[i] ? '#2c3d46' : '#16202a'; g.fillRect(x * c + 0.5, y * c + 0.5, c - 1, c - 1); }
    for (let z = 0; z < 4; z++) { const a = st.zA[s][z]; if (!a) continue; g.fillStyle = a >= 6 ? `rgba(230,90,50,${Math.min(0.5, a * 0.06)})` : `rgba(243,140,70,${Math.min(0.4, a * 0.06)})`; g.fillRect((z % 2) * 3 * c, Math.floor(z / 2) * 3 * c, 3 * c, 3 * c); }
    for (const b of CG.blds(st, s)) {
      const dd = B[b.id], dark = CG.isDark(st, b);
      g.fillStyle = dark ? '#3a3a3a' : LINE_COL[dd.line]; g.globalAlpha = b.crew && b.crew.length ? 1 : 0.55;
      g.fillRect(b.x * c + 1.5, b.y * c + 1.5, b.w * c - 3, b.h * c - 3); g.globalAlpha = 1;
      g.strokeStyle = shade(LINE_COL[dd.line], dd.tier); g.lineWidth = dd.tier; g.strokeRect(b.x * c + 1.5, b.y * c + 1.5, b.w * c - 3, b.h * c - 3);
      if (c * Math.min(b.w, b.h) >= 14) { g.fillStyle = '#10171b'; g.font = `${Math.round(c * 0.6)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(dd.glyph, (b.x + b.w / 2) * c, (b.y + b.h / 2) * c); }
    }
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(3 * c, 0); g.lineTo(3 * c, W); g.moveTo(0, 3 * c); g.lineTo(W, 3 * c); g.stroke();
  }
  function renderRivals() {
    if (U.hush) return;
    const st = U.st, rv = phone() ? [me()].concat(SEATS.filter(s => s !== me())) : SEATS.filter(s => s !== me()), who = st.step && st.step.who;
    $('rivals').innerHTML = rv.map(s => {
      const own = s === me(), L = lead(s), z = st.reckoned ? null : X.zones.find(x => x.id === CG.aiZone(st, s)), cz = CG.czarsOf(st, s);
      const rg = own ? 0 : CG.relOf(st, s, me()), rgH = rg ? `<span class="tiny" style="color:${rg > 0 ? '#9be39b' : '#ff9a7a'}" title="${esc(P(s).name)} ${rg > 0 ? 'likes you' : 'holds a grudge against you'} (${sgn(rg)}): it tips tied seats and votes">${rg > 0 ? '♥' : '☠'}${nu(sgn(rg))}</span>` : '';
      const tag = own ? '' : CG.isHuman(st, s) ? `<span class="tiny pp" title="a person">👤${phone() ? '' : ' person'}</span>` : P(s).left ? `<span class="tiny pp" title="left the colony: a bot plays">${phone() ? '🤖' : 'left the colony: a bot plays'}</span>` : '';
      return `<div class="rv${own ? ' own' : ''}${who === s ? ' turn' : ''}" data-a="${own ? 'own' : 'rival'}" data-s="${s}" style="border-top:3px solid ${seatCol(s)}" title="${esc(P(s).name)}, ${esc(L.title)}"><canvas data-mini="${s}"></canvas><div class="inf"><b style="color:${seatCol(s)}">${own && !watching() ? 'You' : esc(shortNm(s))}</b><span class="sc" title="points if the game ended now: the colours they control (their secret goal is hidden)">${nu(proj(s))}${wo(!SEATS.some(x => proj(x)) ? '–' : ['', '1st', '2nd', '3rd', '4th'][1 + SEATS.filter(x => proj(x) > proj(s)).length])}</span> ${rgH}${tag}${phone() ? '' : `<br><span class="tiny trs">${TR.map(k => `<span style="color:${X.tracks[k].color};opacity:${P(s).tr[k] >= Math.max(...TR.map(t => P(s).tr[t])) ? 1 : 0.35}" title="${X.tracks[k].name} ${P(s).tr[k]}">${X.tracks[k].icon}</span>`).join('')}</span>`}<br>${z ? `<span class="tiny" style="color:${z.color}" title="the AI's view: ${z.name}">${z.icon}</span>` : ''}${cz.length ? `<span class="tiny" title="${cz.map(c => X.czars[c].name).join(', ')}"> ${cz.map(c => X.czars[c].icon).join('')}</span>` : ''}${who === s ? ' <span class="tiny" style="color:var(--gilt)">…</span>' : ''}</div></div>`;
    }).join('');
    for (const cv of $('rivals').querySelectorAll('canvas')) drawMini(cv, cv.dataset.mini, phone() ? 46 : cv.clientWidth || 112);
  }
  // your own colony, big, from any step
  function ownSheet() {
    const st = U.st, s = me();
    modal({ dismiss: 1, html: `<h2>${watching() ? `${esc(P(s).name)}'s colony` : 'Your colony'}</h2><canvas id="bigMini" style="width:300px;height:300px;display:block;margin:8px auto;border-radius:10px"></canvas><p class="small">${CG.blds(st, s).map(b => `${B[b.id].glyph} ${esc(B[b.id].short)}${CG.isDark(st, b) ? ' (dark)' : b.crew.length ? '' : ' (idle)'}`).join(', ') || 'Nothing built yet'}.</p>`, ok: 'Close', mount: () => drawMini($('bigMini'), s, 300) });
  }
  // what is happening, in the empty part of a phone while the others act; the last things that happened first
  function lull(again) {
    const st = U.st, on = (!phone() || U.tab === 'do') && !!U.lullAt; document.body.classList.toggle('lull', on); const el = $('just'); if (!el) return; if (!on) { el.innerHTML = ''; return; }
    const l = U.hush ? [] : U.notes.filter(n => n.r === st.round && n.s).slice(-5).reverse(), r = Tl.ROUND[Tl.phase(st.step ? st.step.k : phaseKey(st))], h = l.length ? `<h3>Just now</h3>${l.map(n => `<div class="jl">${n.s}</div>`).join('')}` : U.hush ? '<h3>The votes are being counted</h3>' : r ? `<h3>${esc(r[1])}</h3><div class="jl">${esc(r[2])}</div>` : '';
    if (el.innerHTML !== h) el.innerHTML = h;
  }
  // a short list of choices on a phone leaves room at the bottom: your colony stands there, big
  function fitOwn() {
    const el = $('ownBig'), pb = $('pbody'); el.hidden = true; if (!phone() || !U.st || U.lullAt || U.tab !== 'do' || !document.body.classList.contains('handup') || document.body.classList.contains('dealt') || pb.classList.contains('foot') || !pb.lastElementChild) return;
    const H = pb.clientHeight, used = pb.lastElementChild.getBoundingClientRect().bottom - pb.getBoundingClientRect().top + pb.scrollTop + 6, px = Math.floor(Math.min(H - Math.max(used, 205) - 34, 280, innerWidth - 40)); if (px < 110) return;
    el.hidden = false; el.innerHTML = `<canvas data-mini="${me()}" style="width:${px}px;height:${px}px"></canvas><b>${watching() ? esc(shortNm(me())) : 'Your colony'} now</b>`; drawMini(el.firstChild, me(), px);
  }
  function rivalSheet(s) {
    const st = U.st, L = lead(s), p = P(s);
    const bl = CG.blds(st, s).map(b => `${B[b.id].glyph} ${esc(B[b.id].short)}${CG.isDark(st, b) ? ' (dark)' : b.crew.length ? '' : ' (idle)'}`).join(', ');
    modal({ dismiss: 1, html: `<h2 style="color:${seatCol(s)}">${esc(p.name)} <small class="muted" style="font-size:14px">${esc(L.title)}</small></h2><p class="small muted">${esc(L.blurb)} Leans ${trI(L.lean)}.</p>
      <canvas id="bigMini" style="width:300px;height:300px;display:block;margin:8px auto;border-radius:10px"></canvas>
      <p class="small">${TR.map(k => `${trI(k)} ${p.tr[k]}`).join(' · ')} · standing (seats and votes, not points)</p><p class="small">Points now: <b>${proj(s)}</b> from the colours they control, plus a secret goal you can't see.</p>
      <p class="small">Buildings: ${bl || 'none'}.</p><p class="small">Aether by corner: ${st.zA[s].map((a, z) => `${zoneName(z)} ${a}`).join(', ')}. Awake: ${CG.awake(st, s).length}. Seats: ${CG.czarsOf(st, s).map(c => X.czars[c].name).join(', ') || 'none'}.</p>`,
      mount: () => drawMini($('bigMini'), s, 300) });
  }
  // info cards: tap a building or a rival to see everything about it
  function showCard(kind, id) {
    if (kind === 'b') return buildingInfo(id);
    if (kind === 'r') return rivalSheet(id);
  }
  U.showCard = showCard;
  // a building's chart: what it makes, what it burns, its corner, and each faction's line (whose worker fires it)
  function chartHtml(bid, b, pl) {
    const st = U.st, s0 = me(), d = B[bid], mine = CG.awake(st, s0);
    const crew = b ? (planCrew(b) || []) : [];
    const y = CG.yieldOf(st, b || { id: bid, owner: s0, x: pl ? pl.x : 0, y: pl ? pl.y : 0, w: d.size[0], h: d.size[1], half: 0 }, crew.length ? crew : [null], { spec: d.slots[0] });
    const out = Object.keys(y.make).map(k => `<i class="chip up pot">${resIco(k)}+${y.make[k]}</i>`).join('') + (y.clean ? `<i class="chip up aeth">Æ−${y.clean}</i>` : '') + (y.aeth ? `<i class="chip dn aeth">Æ+${y.aeth}</i>` : '');
    const up = b ? CG.upkeepOf(st, b.owner, b) : Math.max(0, d.up);
    let z = null; if (b || pl) { const f = b || { x: pl.x, y: pl.y, w: CG.dims(bid, pl.rot)[0], h: CG.dims(bid, pl.rot)[1] }; z = CG.bZone(f); }
    const gain = [{ t: 'tr', k: 'forge', n: d.tier }]; if (d.kind === 'heavy') gain.push({ t: 'tr', k: 'zenith', n: 1 }, { t: 'meter', n: 1 }); if (d.kind === 'clean') gain.push({ t: 'tr', k: 'verdant', n: 1 }, { t: 'meter', n: -1 }); if (d.shield || d.train || d.hub) gain.push({ t: 'tr', k: 'forge', n: 1 });
    const fr = TR.map(k => { const who = (b ? crew.map(c => st.col[c]).filter(c => c && kn(c) && c.loyal === k) : mine.filter(c => kn(c) && c.loyal === k && d.slots.indexOf(c.spec) >= 0)).map(c => c.name.split(' ')[0]); return `<div class="fr${who.length ? ' fire' : ''}"><span style="color:${X.tracks[k].color}" title="${X.tracks[k].name}">${X.tracks[k].icon}</span><span>${esc(d.lines[k][0])}</span><span class="who">${esc(who.slice(0, 3).join(' '))}</span></div>`; }).join('');
    return `<div class="chart"><h4>${d.glyph} ${esc(d.name)} <small class="muted">T${d.tier} · ${d.size.join('×')}${d.kind !== 'neutral' ? ' · ' + d.kind : ''}</small></h4>
      <div class="crow"><span class="cl">Makes</span>${out || '<i class="chip info">—</i>'}<span class="cl">Burns</span><i class="chip ${up ? 'dn' : 'info'} pot">${up ? 'ϟ−' + up : 'ϟ0'}</i></div>
      <div class="crow"><span class="cl">Staff</span>${d.slots.map(sp => `<i class="chip spec" title="${X.specs[sp].name}">${X.specs[sp].icon}</i>`).join('')}${z != null ? `<span class="cl">Corner</span><i class="chip info">${ZS[z]} Æ${st.zA[s0][z]}</i>` : ''}<span class="cl">Build</span>${chipsH(gain)}<i class="chip dn">▣−${CG.costOf(st, s0, bid)}</i></div>
      <div class="frh tiny muted">Each worker fires their faction's line:</div>${fr}</div>`;
  }
  function buildingInfo(iid) {
    const st = U.st, b = st.B[iid]; if (!b) return;
    const d = B[b.id], mine = b.owner === me(), step = st.step;
    const canScrap = mine && step && step.who === me() && step.k === 'build';
    let html = chartHtml(b.id, b, null) + (CG.isDark(st, b) ? '<p class="small" style="color:#ff8a6a">Dark this round.</p>' : '');
    const opts = canScrap ? replaceOpts(iid) : [];
    modal({ dismiss: 1, html, btns: canScrap ? [{ id: 'scrap', t: `Scrap it (+${Math.floor(d.cost / 2)} metal)` }, { id: 'replace', t: opts.length ? `Replace it… (${opts.length} fit)` : 'Replace: nothing fits', dis: !opts.length }, { id: 'ok', t: 'Close', go: 1 }] : [{ id: 'ok', t: 'Close', go: 1 }], on: { scrap: () => act({ type: 'scrap', iid }), replace: () => replaceMenu(iid) } });
  }
  // ---------- scrapping and replacing ----------
  function replaceOpts(iid) { const st = U.st, b = st.B[iid]; return X.BIDS.filter(bid => (!b || bid !== b.id) && !CG.replaceWhy(st, me(), iid, bid, null, null, null, true)); }
  const payTxt = (cost, back) => cost > back ? `pay ${cost - back} metal` : cost < back ? `get ${back - cost} metal back` : 'costs nothing more';
  function bMenu(iid) {
    const st = U.st, b = st.B[iid]; if (!b) return;
    const d = B[b.id], back = Math.floor(d.cost / 2), opts = replaceOpts(iid);
    modal({ dismiss: 1, html: `<h2>${d.glyph} Your ${esc(d.name)}</h2><p class="small">Scrap it to free its ${b.w}×${b.h} spot and get <b>${back} metal</b> back (half its cost). Or replace it: scrap it and build something new in its spot in one step, paying the difference.</p>${opts.length ? '' : '<p class="small muted">Nothing you can build now fits in its spot.</p>'}`,
      btns: [{ id: 'scrap', t: `Scrap it (+${back} metal)` }, { id: 'replace', t: opts.length ? `Replace it… (${opts.length} fit)` : 'Replace: nothing fits', dis: !opts.length }, { id: 'ok', t: 'Close', go: 1 }],
      on: { scrap: () => act({ type: 'scrap', iid }), replace: () => replaceMenu(iid) } });
  }
  function replaceMenu(iid) {
    const st = U.st, b = st.B[iid]; if (!b) return;
    const d = B[b.id], back = Math.floor(d.cost / 2), opts = replaceOpts(iid), on = {};
    const gone = Object.assign({}, st, { B: Object.fromEntries(Object.entries(st.B).filter(([k]) => k !== iid)) }); // the price once the old one is down (the more you own, the dearer the next)
    for (const bid of opts) on['rep:' + bid] = () => startReplace(iid, bid);
    modal({ dismiss: 1, html: `<h2>Replace your ${esc(d.short)}</h2><p class="small">You get ${back} metal back for it. Pick what goes in its spot; you then tap where it goes.</p>`,
      btns: opts.map(bid => ({ id: 'rep:' + bid, t: `${B[bid].glyph} ${esc(B[bid].short)}: ${payTxt(CG.costOf(gone, me(), bid), back)}` })).concat([{ id: 'ok', t: 'Cancel', go: 1 }]), on });
  }
  const aN = w => /^[aeiou]/i.test(w) ? 'an' : 'a';
  function startReplace(iid, bid) {
    U.replacing = iid; U.bsel = bid; U.rot = 0; U.tap = null; U.hover = null; Snd.play('tap'); render();
    panelTop();
    caption(`Replacing your ${esc(B[U.st.B[iid].id].short)} with ${aN(B[bid].short)} ${esc(B[bid].short)}: tap a lit plot over its spot.`);
  }
  // a building you can afford but can't fit: offer to make room
  function noRoom(bid) {
    const st = U.st, d = B[bid], cost = CG.costOf(st, me(), bid), on = {};
    const cands = CG.blds(st, me()).filter(o => !CG.replaceWhy(st, me(), o.iid, bid, null, null, null, true));
    for (const o of cands) on['rp:' + o.iid] = () => startReplace(o.iid, bid);
    modal({ dismiss: 1, html: `<h2>No room for a ${esc(d.name)}</h2><p class="small">It needs ${d.size.join('×')} of open, empty land. ${cands.length ? `Make room: replace one of these with the ${esc(d.short)} in one step (you get half the old building's cost back).` : 'Open more land (missions to new ground, the President\'s land grant), or scrap a building next to free land.'}</p>`,
      btns: cands.map(o => ({ id: 'rp:' + o.iid, t: `Scrap ${esc(B[o.id].short)} to make room: ${payTxt(cost, Math.floor(B[o.id].cost / 2))}` })).concat([{ id: 'ok', t: 'Close', go: 1 }]), on });
  }

  // ---------- assigning ----------
  function ensurePlan() {
    const st = U.st, s = st.step, key = st.round + ':' + me();
    if (U.planKey === key) return;
    U.planKey = key; U.plan = {}; U.selC = null; U.tripAt = s.mids[0] || null; U.warned = 0;
    // last round's buildings carry over, so a settled crew needs no re-sending
    for (const c of CG.awake(st, me())) {
      if (!CG.canWork(st, c)) continue;
      const j = c.job; if (j && /^b:/.test(j)) { const b = st.B[j.slice(2)]; if (b && b.owner === me() && !CG.isDark(st, b) && Object.values(U.plan).filter(x => x === j).length < B[b.id].slots.length) U.plan[c.id] = j; }
    }
    for (const k of Object.keys(s.forced || {})) U.plan[k] = s.forced[k];
  }
  function bestFree(spec, specs) {
    const st = U.st, free = CG.awake(st, me()).filter(c => CG.canWork(st, c) && (!U.plan[c.id] || U.plan[c.id] === 'rest'));
    free.sort((a, b) => ((specs ? specs.indexOf(b.spec) >= 0 : b.spec === spec) - (specs ? specs.indexOf(a.spec) >= 0 : a.spec === spec)) || b.skill - a.skill || (a.id < b.id ? -1 : 1));
    return free[0] || null;
  }
  function assignToBuilding(iid) {
    const st = U.st, b = st.B[iid]; if (!b || b.owner !== me()) return;
    if (CG.isDark(st, b)) { caption(`${B[b.id].short} is dark this round.`, 'bad'); return; }
    const forced = st.step.forced || {};
    const n = Object.keys(U.plan).filter(c => U.plan[c] === 'b:' + iid).length, d = B[b.id];
    let c = U.selC ? st.col[U.selC] : null;
    if (c && forced[c.id]) { caption(`${c.name} is out on a trip.`, 'bad'); return; }
    if (c && U.plan[c.id] === 'b:' + iid) { U.plan[c.id] = 'rest'; U.selC = null; render(); return; }
    if (n >= d.slots.length) { caption(`${d.short} is full (${d.slots.length} places). Tap a worker on it to take them off.`); return; }
    if (!c) { const need = d.slots.filter((sp, i) => true); const have = Object.keys(U.plan).filter(x => U.plan[x] === 'b:' + iid).map(x => st.col[x].spec); const miss = need.filter(sp => { const i = have.indexOf(sp); if (i >= 0) { have.splice(i, 1); return false; } return true; }); c = bestFree(miss[0], miss); }
    if (!c) { caption('Nobody free to send. Take someone off a job first.'); return; }
    if (!CG.canWork(st, c)) { caption(`${c.name} can't work this round.`, 'bad'); return; }
    U.plan[c.id] = 'b:' + iid; U.selC = null; Snd.play('tap'); render();
  }
  // trips: the one you are filling (tap people and they go there), and who of yours goes where
  const tripAt = () => { const s = U.st.step; return s && s.k === 'commit' && s.mids.indexOf(U.tripAt) >= 0 ? U.tripAt : null; };
  const tripCrew = mid => Object.keys(U.plan).filter(c => U.plan[c] === 'm:' + mid && U.st.col[c]);
  const tripOdds = (mid, crew) => CG.oddsFor(U.st, me(), mid, crew, { packs: U.st.step.give[mid] || 0, plan: U.plan });
  function assignToTrip(mid) {
    const st = U.st, c = U.selC ? st.col[U.selC] : null; if (!c) return;
    const w = CG.goWhy(st, me(), c); if (w) { caption(esc(w) + '.', 'bad'); return; }
    U.plan[c.id] = U.plan[c.id] === 'm:' + mid ? 'rest' : 'm:' + mid; U.selC = null; Snd.play('tap'); render();
  }
  // lessons: a building teaches the jobs it uses. One button per job; the lesson goes to a building with a free place
  const lessons = iid => Object.values(U.plan).filter(t => t.indexOf('t:' + iid + ':') === 0).length;
  const teachers = spec => CG.blds(U.st, me()).filter(b => !CG.isDark(U.st, b) && B[b.id].slots.indexOf(spec) >= 0);
  function learnable() { return X.SPECS.map(sp => { const bs = teachers(sp), per = CG.teaches(U.st, me()), ids = Object.keys(U.plan).filter(c => new RegExp('^t:[^:]+:' + sp + '$').test(U.plan[c])); return { sp, n: bs.length, left: bs.reduce((a, b) => a + Math.max(0, per - lessons(b.iid)), 0), ids }; }).filter(x => x.n); }
  function assignToLesson(spec) {
    const st = U.st, name = X.specs[spec].name, on = c => new RegExp('^t:[^:]+:' + spec + '$').test(U.plan[c.id] || '');
    let c = U.selC ? st.col[U.selC] : null;
    if (c && (st.step.forced || {})[c.id]) { caption(`${c.name} is out on a trip.`, 'bad'); return; }
    if (c && on(c)) { U.plan[c.id] = 'rest'; U.selC = null; render(); return; }
    if (!c) c = CG.awake(st, me()).filter(x => CG.canWork(st, x) && (!U.plan[x.id] || U.plan[x.id] === 'rest') && (x.spec === 'civilian' || (x.spec === spec && x.skill < 3))).sort((a, b) => (b.spec === 'civilian') - (a.spec === 'civilian') || b.skill - a.skill || (a.id < b.id ? -1 : 1))[0];
    if (!c) { caption(`Nobody at home needs to learn that. Tap a person first to send them anyway.`); return; }
    const b = teachers(spec).filter(x => lessons(x.iid) < CG.teaches(st, me())).sort((x, y) => new Set(B[x.id].slots).size - new Set(B[y.id].slots).size)[0];
    if (!b) { caption(`Every building that teaches ${name}s has a pupil this round.`, 'bad'); return; }
    const why = CG.trainWhy(st, me(), c, b, spec); if (why) { caption(esc(why) + '.', 'bad'); return; }
    U.plan[c.id] = `t:${b.iid}:${spec}`; U.selC = null; Snd.play('tap'); render();
    caption(c.spec === spec ? `${esc(c.name.split(' ')[0])} gets better: ${esc(name)} level ${c.skill + 1}.` : `${esc(c.name.split(' ')[0])} will be ${aN(name)} ${esc(name)} next round.`);
  }
  const learnHtml = () => `<div class="learn">${learnable().map(l => `<button class="ldrop${l.ids.length ? ' on' : ''}${l.left ? '' : ' full'}" data-a="train" data-spec="${l.sp}" title="${esc(X.specs[l.sp].name)}: ${l.left} place${l.left === 1 ? '' : 's'} left to learn this in your buildings"><b>${X.specs[l.sp].icon} ${esc(X.specs[l.sp].name)}</b><span class="who">${l.ids.map(c => `<i class="w" data-cid="${c}">${esc(U.st.col[c].name.split(' ')[0])}</i>`).join('')}${'○'.repeat(Math.min(5, l.left))}</span></button>`).join('')}</div>`;
  function missionCard(mid, opts) {
    const st = U.st, m = CG.mdef(mid), fac = m.fac, col = m.job ? X.jobs[m.job].color : X.tracks[fac] ? X.tracks[fac].color : fac === 'hole' ? '#c9a24f' : '#9ac4e0';
    const isAI = st.recAI === mid && !st.reckoned, isP = st.recPres === mid, hard = CG.aiHard(st, mid);
    const tgs = [];
    if (isAI) tgs.push(`<span class="tagx" style="color:#f2c27a" title="HALCYON's pick: ${hard} harder. Scientists there learn about HALCYON too">◉ AI</span>`);
    if (isP) tgs.push('<span class="tagx" title="The President\'s pick: on success +1 on its track for each who went">★</span>');
    if (st.forced && st.forced.indexOf(mid) >= 0) tgs.push('<span class="tagx" title="must run this round">!</span>');
    const extra = [m.clear ? `<i class="chip up aeth" title="clears ${m.clear} Aether">Æ−${m.clear}</i>` : '', m.land ? `<i class="chip up" title="+${m.land} plots">⊞+${m.land}</i>` : '', m.ward ? '<i class="chip up" title="a windbreak: quakes pass you for 3 rounds">⛉</i>' : '', m.wake ? '<i class="chip up" title="opens a pod by hand: +1 colonist">☺+1</i>' : '', m.find ? '<i class="chip up" title="may find something">a find?</i>' : '', m.sabotage ? '<i class="chip dn" title="switch off a rival building; caught: −2 Dusk">◼</i>' : ''].join('');
    const key = (opts && opts.key) || 'm:' + mid, cm = chipsNow()[key];
    return `<button class="mcard" style="--c:${col}" data-a="${opts && opts.a || 'rec'}" data-mid="${mid}" data-ck="${key}" title="Need ${m.tg + hard} on the dice (${m.gr + hard} for the full haul) · danger ${m.dg} · takes: ${m.specs.map(s => X.specs[s].name).join(', ')}">
      <h4>${m.job ? `<span style="color:${X.jobs[m.job].color}">${X.jobs[m.job].icon}</span>` : ''}${esc(m.loc ? X.locs[m.loc].name : m.name)} ${tgs.join(' ')}<span class="sp">${m.specs.map(s => X.specs[s].icon).join('')}</span></h4>
      ${m.loc ? suitsH(mid) : ''}${chipsH(cm || [{ t: 'res', s: me(), k: Object.keys(m.rew)[0], n: m.rew[Object.keys(m.rew)[0]] || 1, ok: 1 }], '')}${extra ? `<span class="chips">${extra}</span>` : ''}
    </button>`;
  }

  // ---------- the trips: who goes, what each one needs, what it got, and whether it goes ----------
  // the packs a trip has: 1 food and 1 water each, feeding so many people
  const packsH = (n, x) => `<i class="nd${x === 1 ? ' ok' : x === 0 || !n ? ' no' : ''}" title="${n} pack${n === 1 ? '' : 's'}: ${n} food and ${n} water, enough for ${n * CG.packFeeds(U.st)} people">▤${nu(n)}${wo(x === 0 ? ' not enough' : n ? ` feeds ${n * CG.packFeeds(U.st)}` : ' no food')}</i>`;
  // the chance in a word, and what a trip needs in people, not dice
  const oddsW = p => p >= 0.9 ? 'Safe' : p >= 0.7 ? 'Likely' : p >= 0.4 ? 'Even' : p >= 0.1 ? 'Unlikely' : 'Too weak';
  const needN = mid => { const st = U.st, l = Object.values(st.col).filter(c => c.state === 'awake'), a = l.length ? l.reduce((x, c) => x + c.skill, 0) / l.length : 1; return Math.max(1, Math.ceil(CG.targetOf(st, mid) / (4 + a))); };
  const needH = mid => `<i class="nd" title="it needs ${CG.targetOf(U.st, mid)} on the dice, everybody's together: about ${needN(mid)} people">${nu('⚄ ' + CG.targetOf(U.st, mid))}${wo(phone() ? `☺${needN(mid)}` : `☺ about ${needN(mid)}`)}</i>`;
  const oddsH = (p, t) => `<i class="od ${p >= 0.7 ? 'up' : p >= 0.4 ? 'mid' : 'dn'}">${nu(pct(p))}${wo(oddsW(p))}${t ? ` <small>${t}</small>` : ''}</i>`;
  const placeN = mid => esc(X.locs[CG.mdef(mid).loc].name), tripsNow = () => (U.st.trips || []).filter(mid => (U.st.miss || {})[mid]), voteOf = mid => (U.st.voted || []).find(v => v.mid === mid) || { by: [] };
  // who voted for a place: a chip a leader, with how many cards
  const votersH = mid => { const n = {}; for (const s of voteOf(mid).by) n[s] = (n[s] || 0) + 1; return SEATS.filter(s => n[s]).map(s => `<i class="sn" style="--s:${seatCol(s)}" title="${esc(nm(s))}: ${n[s]} card${n[s] === 1 ? '' : 's'} for it">${esc(shortNm(s))}${n[s] > 1 ? ' ' + n[s] : ''}</i>`).join(''); };
  // the jobs that count most at a place, in words
  const suitsH = (mid, short) => { const l = Tl.suits(U.st, mid); return l.length ? `<span class="suits" title="these jobs count ${X.strength.right} there, any other job ${X.strength.job}, a Civilian ${X.strength.regular}">Best: ${l.map(k => `<span class="sic">${X.specs[k].icon}</span>${short ? '' : ' ' + esc(X.specs[k].name) + 's'}`).join(short ? '' : ', ')}</span>` : ''; };
  // the prizes a trip has if it works: what the cards played there give
  const poolH = mid => { const l = CG.pool(U.st, CG.mdef(mid).loc).give.map(c => prizeWords({ cards: [c.id] }).join(' and ')), m = CG.mdef(mid); return l.concat(m.find ? ['A find'] : []).map(t => `<span>★ ${esc(t)}</span>`).join(''); };
  function tripRow(mid, o) {
    o = o || {}; const st = U.st, J = X.jobs[CG.mdef(mid).job], b = o.a;
    return `<${b ? `button data-a="${b}" data-mid="${mid}"` : 'div'} class="trip${o.on != null ? o.on ? ' on' : ' offt' : ''}" style="--k:${J.color}"><span class="tn">${J.icon} ${placeN(mid)}${st.recAI === mid && !st.reckoned ? ' <small title="HALCYON\'s pick: harder">◉</small>' : ''}${st.recPres === mid ? ' <small title="the President\'s pick">★</small>' : ''}</span><span class="ts">${o.mid ? o.mid : `<small class="nu">${voteOf(mid).by.length} vote${voteOf(mid).by.length === 1 ? '' : 's'}</small> ${votersH(mid)}`}</span><span class="tnd">${o.right != null ? o.right : needH(mid)}</span>${o.pool === 0 ? '' : `<span class="pz">${suitsH(mid)} ${poolH(mid) || '<span class="muted">no prizes</span>'}</span>`}${o.tag ? `<span class="tg2">${o.tag}</span>` : ''}</${b ? 'button' : 'div'}>`;
  }
  // everybody's people, side by side: how strong each group is, who eats, and how likely it is
  function musterHtml(list) {
    const st = U.st;
    return `<div class="trips">${list.map(x => { const crew = x.crew.filter(c => st.col[c]), g = {}; for (const c of crew) { const o = st.col[c].owner, y = g[o] = g[o] || { n: 0, s: 0 }; y.n++; y.s += CG.strength(st, st.col[c], x.mid); }
      const l = Object.keys(g).sort((a, b) => g[b].s - g[a].s), od = CG.oddsFor(st, me(), x.mid, crew, { packs: x.got });
      return tripRow(x.mid, { pool: 0, mid: l.map(s => `<i class="sn" style="--s:${seatCol(s)}" title="${esc(nm(s))}: ${g[s].n} people, strength ${g[s].s}">${s === me() ? 'You' : esc(shortNm(s))} ${nu(`<b>${g[s].s}</b>`)}</i>`).join(wo('›')), right: `${packsH(x.got, x.hungry.length ? 0 : 1)}${od ? oddsH(od.p) : ''}`, tag: x.hungry.length ? `<span class="badc">${nu(`${x.hungry.length} of ${crew.length} go hungry: they roll ${X.lack.dice} lower`)}${wo(x.hungry.length === crew.length ? 'They all go hungry' : 'Some go hungry')}</span>` : '' }); }).join('')}</div>`;
  }
  const step2 = (a, id, n, less, more, w) => `<span class="st2"><button class="btn" data-a="${a}" data-d="-1" data-v="${id}"${less ? '' : ' disabled'} aria-label="less">−</button><b>${n}</b><button class="btn" data-a="${a}" data-d="1" data-v="${id}"${more ? '' : ' disabled'} aria-label="more">+</button>${w ? `<small>${w}</small>` : ''}</span>`;
  const packsW = n => `${n} pack${n === 1 ? '' : 's'}`, feedsW = n => n ? `feeds ${n * CG.packFeeds(U.st)}` : 'feeds nobody';
  // the Supply Czar: which places get packs, and how many each
  // a choice that ends with a button: the list scrolls, the button stays under it and never lies on it
  const footH = (body, foot) => `<div class="pscroll">${body}</div><div class="pfoot">${foot}</div>`;
  function supplyHtml(step) {
    const st = U.st; if (U.supKey !== st.round) { U.supKey = st.round; U.supG = Tl.packs(st, me(), step); }
    const G = U.supG, all = step.mids.reduce((a, m) => a + (G[m] || 0), 0), T = CG.tonight(st), left = k => step[k] - all;
    const row = k => `<div class="wrow${left(k) < T[k].all ? ' bad' : ''}"><i class="ti">${X.res[k].icon}</i><span>${left(k)} ${RESW[k]} stay${left(k) === 1 ? 's' : ''} in the pot. Tonight takes ${T[k].all}, before the buildings add theirs${st.lastMade ? ` (${st.lastMade[k]} last round)` : ''}</span></div>`;
    return footH(`<div class="sec">${advH()}<h3>▤ Who gets supplies? <small>${all} of ${step.max} packs</small></h3><div class="trips">${step.mids.map(m => tripRow(m, { pool: phone() ? 0 : 1, right: step2('sup', m, G[m] || 0, G[m] > 0, all < step.max, feedsW(G[m] || 0)) })).join('')}</div>
      <div class="box facts">${row('food')}${row('o2')}<div class="wrow"><i class="ti">☹</i><span>If food or water runs out tonight, you lose this seat</span>${whyB(['loseseat'])}</div></div></div>`, `<button class="btn go big" data-a="supgo">${all ? `Send ${packsW(all)}` : step.max ? 'Send nothing' : 'The pot is empty: send nothing'}</button>`);
  }
  // the Mission Czar: the places with votes; pick the trips. The packs stay where the Supply Czar put them
  function announceHtml(step) {
    const st = U.st; if (U.annKey !== st.round) { U.annKey = st.round; U.annSel = []; }
    const n = U.annSel.length, was = m => step.give[m] || 0, dry = U.annSel.filter(m => !was(m)), who = st.sup.by === me() ? 'You' : st.sup.by ? esc(shortNm(st.sup.by)) : 'Nobody';
    return footH(`<div class="sec">${advH()}<h3>➤ Which trips go? <small>${n} of ${step.max}</small></h3><div class="trips">${step.mids.map(m => { const on = U.annSel.indexOf(m) >= 0; return tripRow(m, { a: 'ann', on, pool: phone() ? 0 : 1, right: needH(m) + packsH(was(m)), tag: on ? was(m) ? '✓ goes' : '<span class="badc">✓ goes, with no food</span>' : '' }); }).join('')}</div>
      <div class="box facts"><div class="wrow${dry.length ? ' bad' : ''}"><i class="ti">${dry.length ? '☹' : '▤'}</i><span>${dry.length ? `${esc(dry.map(m => X.locs[CG.mdef(m).loc].name).join(' and '))} got no packs. Everybody there goes hungry, and if it fails it is on you` : step.min ? `${who} sent the packs, and you can't move them. A trip with none is on you if it fails` : 'No place got packs. You may send no trips'}</span>${whyB(['whose'])}</div>
      <div class="wrow"><i class="ti">⚖</i><span>If most of your trips fail, you lose this seat</span>${whyB(['loseseat'])}</div></div></div>`, `<div class="row"><button class="btn sm" data-a="annauto">Suggest</button><button class="btn go" data-a="anngo"${n >= step.min ? '' : ' disabled'}>${n ? `Announce ${n} trip${n === 1 ? '' : 's'}` : step.min ? 'Pick a trip' : 'Send no trips'}</button></div>`);
  }
  // everybody, in secret, in one go: a trip, a building or a lesson for each of your people
  function tripDrops(step) {
    const st = U.st, sel = U.selC && st.col[U.selC], can = sel && !CG.goWhy(st, me(), sel), at = tripAt();
    const tg = tagsOf(CG.awake(st, me()).map(c => c.id));
    return `<div class="mdrops${step.mids.length === 4 ? ' m4' : ''}">${step.mids.map(m => {
      const J = X.jobs[CG.mdef(m).job], crew = tripCrew(m), od = tripOdds(m, crew), feeds = (step.give[m] || 0) * CG.packFeeds(st);
      const o2 = can && crew.indexOf(sel.id) < 0 ? tripOdds(m, crew.concat(sel.id)) : null, cl = o2 && o2.mood.n < (od ? od.mood.n : 0);
      return `<button class="mdrop${at === m ? ' at' : ''}${crew.length ? ' on' : ''}${o2 ? ' drop' : ''}" data-a="trip" data-mid="${m}" style="--c:${J.color}" title="${placeN(m)}: needs ${CG.targetOf(st, m)} on the dice, everybody's together"><b>${J.icon} ${placeN(m)}${st.recAI === m && !st.reckoned ? ' ◉' : ''}</b><span class="who">${(phone() && crew.length > 3 ? crew.slice(0, 2) : crew).map(c => `<i class="w${(step.forced || {})[c] ? ' fx' : ''}" data-cid="${c}">${esc(phone() && crew.length > 1 ? tg[c] : st.col[c].name.split(' ')[0])}</i>`).join('')}${phone() && crew.length > 3 ? `<i class="w more">+${crew.length - 2}</i>` : ''}${crew.length ? '' : '<span class="muted">nobody yet</span>'}</span>
        <span class="mft">${o2 ? `${oddsH(o2.p)}<i class="str s${CG.strength(st, sel, m)}${CG.strength(st, sel, m) >= X.strength.right ? '' : ' nu'}">${nu('+' + CG.strength(st, sel, m))}${wo('★')}</i>${cl ? '<i class="od dn">⚡ argue</i>' : ''}` : `${od ? oddsH(od.p) : needH(m)}<i class="od${crew.length > feeds ? ' dn' : ''}" title="packs for ${feeds} people, everybody's together">▤ ${wo(feeds ? phone() ? '' : 'feeds ' : 'none')}${feeds ? feeds : nu(0)}</i>${od && od.mood.n ? `<i class="od ${od.mood.n > 0 ? 'up' : 'dn'}">${od.mood.n > 0 ? '☺' : '⚡'}${nu(sgn(od.mood.n))}</i>` : ''}`}</span></button>`; }).join('')}</div>${tripWord(step)}`;
  }
  // one line under the trips: what is wrong with the one you are filling, or who suits it and what it can bring
  function tripWord(step) {
    const st = U.st, m = tripAt() || step.mids[0]; if (!m) return ''; const crew = tripCrew(m), od = tripOdds(m, crew), feeds = (step.give[m] || 0) * CG.packFeeds(st), f = c => esc((st.col[c] || { name: '?' }).name.split(' ')[0]), N = placeN(m), md = od && od.mood;
    const row = (c, t, why, bad) => `<div class="wrow tword${bad ? ' bad' : ''}"><i class="ti">${c}</i><span>${t}</span>${whyB(why)}</div>`, dgr = od ? Math.round(od.risk * 6) : 0;
    if (md && md.clash) return row('⚡', `${N}: ${f(md.clash[0])} and ${f(md.clash[1])} are zealots from opposite sides. They argue, ${nu(`the trip rolls ${-md.n} lower`)}${wo('and the trip suffers')}`, ['argue'], 1);
    if (md && md.n < 0) return row('⚡', `${N}: ${md.far ? `${f(md.far[0])} and ${f(md.far[1])} believe very different things` : 'they are far apart'}. They argue, ${nu(`the trip rolls ${-md.n} lower`)}${wo('and the trip suffers')}`, ['argue'], 1);
    if (crew.length > feeds) return row('▤', `${N}: packs for ${feeds || 'nobody'}, and you alone send ${crew.length}. The hungry ${nu(`roll ${X.lack.dice} lower`)}${wo('are weak')}`, ['lack'], 1);
    if (dgr >= 3) return row('⚠', `${N}: ${nu(`${dgr} in 6 `)}${wo('danger! ')}somebody ${wo('may')} ${nu('gets')} ${wo('get')} hurt`, ['danger', dgr], 1);
    if (phone()) return row(X.jobs[CG.mdef(m).job].icon, `${suitsH(m)}. ${od ? `${nu(pct(od.p))}${wo(oddsW(od.p))} with only yours` : `${nu(`${CG.targetOf(st, m)} on the dice`)}${wo(`About ${needN(m)} people`)}`}`, ['strong']);
    return row(X.jobs[CG.mdef(m).job].icon, `${N}: ${suitsH(m)}. ${od ? `${nu(pct(od.p))}${wo(oddsW(od.p))} with only yours; others may come too` : `${nu(`${CG.targetOf(st, m)} on the dice`)}${wo(`About ${needN(m)} people should do it`)}, everybody's together`}${phone() ? '' : `. <span class="pz1">${poolH(m) || 'No prizes'}</span>`}`, ['strong']);
  }
  function commitHtml(step) {
    ensurePlan(); const st = U.st, free = freeN();
    const send = `<div class="sendrow"><button class="btn sm" data-a="autoplan">Suggest</button><button class="btn sm ghost" data-a="clearplan">Clear</button>${phone() ? '<button class="btn sm belbtn" data-a="belmap" title="What your people believe">Beliefs</button>' : ''}<button class="btn go" data-a="sendplan">${free ? `Done (${free} free)` : 'Done'}</button></div>`;
    if (phone()) return `${step.mids.length ? tripDrops(step) : '<p class="small muted">No trips this round.</p>'}${learnHtml()}<div class="tray">${crewList().filter(c => CG.canWork(st, c)).map(crewCard).join('')}</div>${send}`;
    return `<div class="sec">${advH()}<h3>➤ Trips <small>${tripAt() ? `tap people below to send them to ${placeN(tripAt())}` : 'tap a trip, or drag people onto it'}</small></h3>${step.mids.length ? tripDrops(step) : '<p class="small muted">No trips this round.</p>'}</div><div class="sec"><p class="small muted" style="margin:0 0 4px">⌂ Your buildings: tap one on your grid, or drag people onto it.</p><h3>✎ Learn a job ${whyB(['train'])}</h3>${learnHtml()}</div>${send}`;
  }

  // ---------- trading with the others, and a quiet word ----------
  const THW = { metal: 'metal', goods: 'trade goods', rare: 'rare metal', art: 'artifact', bps: 'blueprint', food: 'food', o2: 'water', energy: 'power' };
  const bagN = b => Object.keys(b).reduce((o, k) => { if (b[k] > 0) o[k] = b[k]; return o; }, {});
  function marketHtml(step) {
    const st = U.st, s0 = me(), rv = SEATS.filter(s => s !== s0); if (!U.mk || U.mk.r !== st.round) U.mk = { r: st.round, to: rv[0], give: {}, want: {} };
    const M = U.mk, to = M.to; for (const k of X.market.things) { M.give[k] = Math.min(M.give[k] || 0, CG.have(st, s0, k)); M.want[k] = Math.min(M.want[k] || 0, CG.have(st, to, k)); }
    const g = bagN(M.give), w = bagN(M.want), some = Object.keys(g).length && Object.keys(w).length, y = some ? CG.wouldTake(st, to, s0, g, w) : null, hum = CG.isHuman(st, to);
    const deal = k => { const d = CG.dealDef(step.deals[k]), ai = k === 'halcyon'; return tellOpt(`<button class="btn opt" data-a="deal" data-v="${k}"${step.dealt ? ' disabled' : ''}><span class="t">${ai ? '◉ HALCYON' : '⚑ The rebels'}: ${esc(d.name)}</span><span class="c">${esc(d.say)}</span><span class="g">${esc(d.text)}</span><span class="w">HALCYON likes you 1 ${ai ? 'more' : 'less'}. 1 time in ${X.market.found} everybody finds out</span></button>`, [{ t: d.text, good: 1, why: ['yours'] }, { t: `1 time in ${X.market.found} people find out: they like you less, and voters call you greedy`, bad: 1, why: ['deal'] }]); };
    return footH(`<div class="sec">${advH(1)}<h3>⚖ Trade <small>${step.left} offer${step.left === 1 ? '' : 's'} left</small></h3><div class="row tabs3">${rv.map(s => `<button class="btn sm${s === to ? ' on' : ''}" data-a="mkto" data-s="${s}" style="border-bottom:3px solid ${seatCol(s)}">${esc(shortNm(s))}</button>`).join('')}</div>
      <table class="mkt"><tr><th>You have</th><th>You give</th><th></th><th>You get</th><th>${esc(shortNm(to))} has</th></tr>${X.market.things.filter(k => CG.have(st, s0, k) || CG.have(st, to, k)).map(k => { const a = CG.have(st, s0, k), b = CG.have(st, to, k); return `<tr><td>${a || '–'}</td><td>${a ? step2('mkg', k, M.give[k], M.give[k] > 0, M.give[k] < a) : ''}</td><td title="${THW[k]}" style="color:${resCol(k)}">${resIco(k)}<small>${THW[k]}</small></td><td>${b ? step2('mkw', k, M.want[k], M.want[k] > 0, M.want[k] < b) : ''}</td><td>${b || '–'}</td></tr>`; }).join('')}</table>
      <div class="wrow${y ? y.hint === 2 ? ' good' : y.hint ? '' : ' bad' : ''}"><i class="ti">☞</i><span>${!some ? 'Pick what you give and what you get.' : hum ? `${esc(P(to).name)} is a person: ask and see.` : `${['They will likely say no', 'They could say yes or no', 'They will likely say yes'][y.hint]}: ${esc(y.why)}.`}</span>${whyB(['price'])}</div>
      <div class="row"><button class="btn${some && step.left ? ' go' : ''}" data-a="offer"${some && step.left ? '' : ' disabled'}>${some ? `Offer ${esc(Tl.bag(g))} for ${esc(Tl.bag(w))}` : 'Make an offer'}</button></div></div>
      <div class="sec"><h3>☾ A quiet word <small>${step.dealt ? 'done for this round' : 'one a round, only you know'}</small></h3>${deal('halcyon')}${deal('rebel')}</div>`, '<button class="btn go big" data-a="mkdone">Go on to building</button>');
  }
  function answerHtml(step) {
    const st = U.st, y = CG.wouldTake(st, me(), step.from, step.give, step.want), short = CG.badBag(st, me(), step.want), line = (b, s) => Object.keys(b).map(k => `<span class="chip" style="--k:${resCol(k)}">${resIco(k)} ${b[k]} ${THW[k]}</span>`).join(' ');
    return `<div class="sec"><h3>⚖ ${whoS(step.from)} offers you a trade</h3><div class="box facts"><div class="wrow big good"><span>You get ${line(step.give)}</span></div><div class="wrow big bad"><span>You give ${line(step.want)}</span></div><div class="wrow"><i class="ti">☞</i><span>${short ? `You can't: ${esc(short)}` : `${['For you it looks poor', 'For you it looks about even', 'For you it looks good'][y.hint]}, by what you have now`}</span>${whyB(['price'])}</div></div><div class="row"><button class="btn" data-a="ans" data-v="0">No</button><button class="btn go" data-a="ans" data-v="1"${short ? ' disabled' : ''}>Yes, trade</button></div></div>`;
  }

  // ---------- the advisors, and the sheets that show why ----------
  // what one of them would do now. act: the market's tip comes with a button that fills it in
  function advH(all) {
    if (phone() && !all && /^(draft|commit)$/.test((U.st.step || {}).k)) return ''; const s = Tl.suggest(U.st, me()); if (!s) return ''; const w = Tl.WHO[s.w];
    return `<div class="advz"><i class="av a${s.w}" data-a="council" title="Your advisors: tap to hear all three">${esc(w.n[0])}</i><span><b>${esc(w.n)}</b> ${esc(s.t)}${s.a ? ' <button class="btn sm" data-a="mkfill">Use it</button>' : ''}</span>${whyB(s.why)}</div>`;
  }
  const councilHtml = () => Tl.council(U.st, me()).map((a, i) => `<div class="advb"><h3><i class="av a${i}">${esc(a.n[0])}</i> ${esc(a.n)} <small>${esc(a.job)}</small></h3>${a.lines.map(l => `<div class="wrow${l.good ? ' good' : l.bad ? ' bad' : ''}"><span>${esc(l.t)}</span>${whyB(l.why)}</div>`).join('')}</div>`).join('');
  function council() { U.whys = U.whys || []; modal({ dismiss: 1, html: `<h2>Your advisors</h2>${busy() ? '' : advH(1)}${councilHtml()}`, ok: 'Close' }); }
  // the pot: what tonight takes and why, and every line of this round's and the last round's sums
  const GRPW = { made: 'your buildings and everybody\'s made', haul: 'brought home by trips', trips: 'sent with the trips', saved: 'saved by the people on some lines', volcano: 'the Volcano and HALCYON', taken: 'taken or traded by leaders', other: 'everything else' };
  const grpW = (g, k) => g === 'made' ? 'made by everybody\'s buildings' : GRPW[g] || (X.useWhy[g] ? X.useWhy[g][k] || X.useWhy[g].all : g);
  function sumsH(T, only) {
    return `<div class="sums">${RES4.filter(k => !only || only.indexOf(k) >= 0).map(k => { const t = T[k]; return `<div class="sum"><b style="color:${X.res[k].color}">${X.res[k].icon} ${esc(cap1(RESW[k]))}</b><div class="sl"><span>It had</span><b>${t.at}</b></div>${t.rows.filter(r => r.n || r.miss).map(r => `<div class="sl ${r.n > 0 ? 'ok' : 'badc'}"><span>${esc(grpW(r.g, k))}${r.miss ? ` (${r.miss} short)` : ''}</span><b>${sgn(r.n)}</b></div>`).join('')}<div class="sl tot"><span>Now</span><b>${t.left}</b></div></div>`; }).join('')}</div>`;
  }
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
  function potSheet() {
    const st = U.st, T = CG.tonight(st), K = ['o2', 'food', 'energy'];
    modal({ dismiss: 1, html: `<h2>The shared pot</h2><h3>What tonight takes ${whyB(['pot'])}</h3><div class="sums">${K.map(k => { const by = T[k].by, h = st.pot[k], u = T[k].all; return `<div class="sum"><b style="color:${X.res[k].color}">${X.res[k].icon} ${esc(cap1(RESW[k]))}</b>${Object.keys(by).filter(g => by[g]).map(g => `<div class="sl"><span>${esc(grpW(g, k))}</span><b>${by[g]}</b></div>`).join('') || '<div class="sl muted"><span>nothing more</span><b>0</b></div>'}<div class="sl tot"><span>In all</span><b>${u}</b></div><div class="sl ${h < u ? 'badc' : 'ok'}"><span>The pot has ${h}</span><b>${h < u ? `${u - h} short` : 'enough'}</b></div></div>`; }).join('')}</div>
      <p class="small muted">Trips take their packs when they leave: 1 food and 1 water a pack. ${st.flags.muster ? '' : 'Those are not in the sums above.'}</p>
      <h3>This round so far ${whyB(['sums'])}</h3>${sumsH(CG.tally(st))}${st.lastTally ? `<h3>Last round</h3>${sumsH(st.lastTally)}` : ''}`, ok: 'Close' });
  }
  // the round, step by step, with where we are now
  function roundSheet() { const at = Tl.phase(U.st.step ? U.st.step.k : phaseKey(U.st)); modal({ dismiss: 1, html: `<h2>A round, step by step</h2>${Tl.ROUND.map((x, i) => `<div class="rstep${i === at ? ' now' : i < at ? ' done' : ''}"><b>${i + 1}</b><span><b>${esc(x[1])}</b>${i === at ? ' <small>now</small>' : ''}<br>${esc(x[2])}</span></div>`).join('')}`, ok: 'Close' }); }
  function airSheet() { const st = U.st, l = Tl.air(st, me()), E = CG.evCols(st); modal({ dismiss: 1, html: `<h2>Æ What dirty air does to you</h2>${l.map(a => `<div class="wrow${a.bad ? ' bad' : ''}"><i class="ti">Æ</i><span>${esc(a.t)}</span></div>`).join('') || '<p>Your grid is clean.</p>'}<div class="wrow"><i class="ti">♨</i><span>All four grids together have ${E.aether}. That makes the Volcano bite ${Tl.HARD[E.cols.planet]}</span>${whyB(['bite'])}</div><div class="wrow"><i class="ti">❦</i><span>Clean it with the right buildings and techs, or trips that clear it. Heavy buildings and people add to it</span>${whyB(['aether'])}</div>`, ok: 'Close' }); }

  // ---------- the side panel: what you can do now ----------
  // the 💡 advice line: one plain sentence on what to do now
  function advice() {
    const st = U.st, step = st.step, s0 = me(), p = P(s0);
    if (st.over) return 'The game is over.';
    if (!step || step.who !== s0) return step ? `${P(step.who).name} ${waitWhat(step)}` : 'Watch the round.';
    const k = step.k;
    if (k === 'place') return `Tap a lit plot for your ${B[step.need[0]].short}.`;
    if (k === 'wake') return step.open ? 'Pick 3 to wake with you.' : `Pick ${step.n} to wake.`;
    if (k === 'commit') {
      ensurePlan();
      const idle = CG.blds(st, s0).filter(b => !CG.isDark(st, b) && !Object.values(U.plan).some(x => x === 'b:' + b.iid));
      const free = CG.awake(st, s0).filter(c => CG.canWork(st, c) && (!U.plan[c.id] || U.plan[c.id] === 'rest')), civ = free.filter(c => c.spec === 'civilian').length;
      if (idle.length && free.length) return `Your ${B[idle[0].id].short} is empty, so it makes nothing. Send somebody.`;
      if (step.mids.length && !Object.values(U.plan).some(t => /^m:/.test(t))) return 'Tap a trip, then tap who goes. Only people on a trip bring home a share.';
      if (civ && learnable().some(l => l.left)) return `${civ} Civilian${civ === 1 ? '' : 's'} free: let them learn a job, so they can go on trips.`;
      return free.length ? `${free.length} still free. Give them something to do.` : 'Everyone has something to do.';
    }
    if (k === 'build') {
      if (p.plots > 0 && CG.openable(st, s0).length) return 'Tap a striped plot to open it.';
      const can = X.BIDS.filter(b => !CG.canBuild(st, s0, b, true));
      return can.length ? 'Pick a building, then a plot.' : 'Nothing affordable: end your build.';
    }
    return ''; // the chips on each choice say it
  }
  const freeN = () => { ensurePlan(); return CG.awake(U.st, me()).filter(c => CG.canWork(U.st, c) && (!U.plan[c.id] || U.plan[c.id] === 'rest')).length; };
  // choices everybody makes at once stay on screen while the others' moves play around them
  const OPENLY = /^(nominate|draft|commit|market|build|place|side|perk)$/, shownKey = s => `${U.st.round}.${s.k}.${s.pass || ''}`;
  const waiters = () => SEATS.filter(s => s !== you() && CG.stepFor(RAW, s));
  // the line that says what is happening; its metal is the metal your stash shows, also while that is still moving
  // your next move is known, but what just happened is still being shown: nothing to press yet, and the screen says so
  const holding = () => { const s = U.st.step; return !U.st.over && !!s && s.who === me() && busy() && !(OPENLY.test(s.k) && U.shown === shownKey(s)); };
  function goalLine() {
    const st = U.st, step = st.step, mine = step && step.who === me(); if (U.hush || (watching() && !st.over)) return;
    const sy = holding() ? { t: step.k === 'draft' && step.pass > 1 ? 'Everybody has voted. These are the cards. Your next vote comes in a moment.' : 'Look what happened. Your move comes in a moment.', why: Tl.waitWhy(step.k) } : mine && !st.over ? (U.bsel && step.k === 'build' ? { t: `${phone() ? 'Tap a lit plot, then tap it again' : 'Click a lit plot'} to build it there.`, why: ['building'] } : step.k === 'commit' ? { t: advice(), why: ['building'] } : Tl.story(st, me())) : step && !st.over ? { t: `${P(step.who).name.split(' ').pop()} ${waitWhat(step)}`, why: Tl.waitWhy(step.k) } : { t: st.over ? 'The game is over.' : 'Watch the round.', why: ['win'] };
    if (sy && mine && !holding() && step.k === 'build') sy.t = sy.t.replace(/^You have \d+ metal/, `You have ${stashShown('metal')} metal`);
    const h = sy ? `<span class="adv">${esc(sy.t)}</span>${whyB(sy.why)}` : ''; if ($('nowGoal')._h !== h) { $('nowGoal').innerHTML = h; $('nowGoal')._h = h; }
  }
  // land you got and have not opened yet: the build step can't end before it is open
  const toOpen = () => { const st = U.st; return st && st.step && st.step.k === 'build' && P(me()).plots > 0 ? Math.min(P(me()).plots, CG.openable(st, me()).length) : 0; };
  function renderPanel() {
    makeRoom(); U.lullAt = 0;
    if (U.hush) { $('nowPh').innerHTML = '<b>Election</b>'; $('nowGoal').innerHTML = '<span class="adv">The votes are being counted.</span>'; $('nowGoal')._h = ''; $('pbody').classList.remove('foot'); $('pbody').innerHTML = ''; U.panelH = null; U.needRender = true; U.lullAt = 1; lull(); fitOwn(); return; }
    const st = U.st, step = st.step, mine = step && step.who === me();
    const ph = phaseKey(st);
    // a phone's draft: "Play 1/3", your move shown by the cards themselves
    const dr = phone() && mine && step.k === 'draft';
    { const pi = step && st.round && !st.over ? Tl.phase(step.k) : -1, hold = holding(), t = mine && step.k === 'draft' ? hold && step.pass > 1 ? `Vote ${step.pass - 1} of ${step.of}: the cards` : `Vote ${step.pass} of ${step.of}${phone() ? ': where do we go?' : ''}` : PHNAME[step ? step.k : ph] || '';
      $('nowPh').innerHTML = `${pi >= 0 && !dr ? `<button class="stepn" data-a="roundinfo" title="${esc(Tl.ROUND[pi][2])} Tap for the whole round">${nu(`${phone() ? '' : 'Step '}${pi + 1}/${Tl.ROUND.length}`)}${wo('The round')}</button>` : ''}<b>${esc(t)}${mine && step.k === 'build' && U.bsel ? `: ${B[U.bsel].glyph} ${esc(B[U.bsel].name)}` : ''}</b>${step && !mine ? ` <span style="color:${seatCol(step.who)}">${esc(waiters().map(s => P(s).name).join(', ') || P(step.who).name)}…</span>` : mine && !hold && !(step.k === 'build' && U.bsel) ? (phone() && step.k === 'commit' && U.tab === 'do' ? ` <span style="color:var(--gilt)">${freeN()} free${tripAt() ? ' · tap who goes' : ''}</span>` : ' <span style="color:var(--gilt)">your move</span>') : ''}${!st.round ? '' : `<button class="stepn right" data-a="council" title="Seats, people and stores: what your three advisors see">💬${phone() ? '' : ' Advisors'}</button>`}`; }
    goalLine();
    document.body.classList.toggle('watching', watching()); $('tabs').querySelector('[data-t="colony"]').textContent = watching() ? 'Colony' : 'You'; if (watching() && !st.over) { $('nowGoal').innerHTML = watchBar(); $('nowGoal')._h = ''; }
    if (phone()) for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.t === U.tab);
    let h = ''; U.whys = [];
    if (phone() && U.tab !== 'do') {
      h = U.tab === 'crew' ? `<div class="sec"><div style="display:flex;flex-wrap:wrap;gap:6px">${crewList().map(crewCard).join('')}</div></div>`
        : U.tab === 'colony' ? `<div class="box">${meHtml()}</div>${watching() ? '' : `<div class="box" style="margin-top:8px">${councilHtml()}</div>`}`
        : U.tab === 'seats' ? `<div class="box">${fcHtml()}</div><div class="box" style="margin-top:8px">${moodFull()}</div>`
        : `<div class="box"><h3>⚛ What you know</h3>${techTree(0)}<div class="wrow"><span>Scientists bring research home from trips that work.</span>${whyB(['science'])}</div></div>`;
      $('pbody').classList.remove('foot'); $('pbody').innerHTML = h; lull(); fitOwn(); moreHint(); return;
    }
    if (st.over) h = `<div class="sec"><h3>The game is over</h3><button class="btn go big" data-a="endsheet">See how it ended</button></div>`;
    else if (holding()) { h = `<div class="sec muted small">…</div>`; U.needRender = true; U.lullAt = 1; }
    else if (mine) { U.shown = shownKey(step); h = ((/^(wake|hit|reply|grant|give|approve)$/.test(step.k) || (step.k === 'punish' && !phone())) || (step.k === 'build' && !phone()) ? advH() : '') + stepHtml(step); }
    else h = waitHtml();
    { const i = h.indexOf('<div class="pscroll">'); if (i > 0) h = '<div class="pscroll">' + h.slice(0, i) + h.slice(i + 21); } // the advisor's line scrolls with the list
    const tr0 = $('pbody').querySelector('.tray'), sx = tr0 ? tr0.scrollLeft : 0, was = U.panelH, sc0 = $('pbody').querySelector('.pscroll'), sy0 = sc0 ? sc0.scrollTop : 0; $('pbody').classList.toggle('foot', /^<div class="pscroll">/.test(h));
    // the same choices are left alone (others may move while you choose: drawing them again under a finger would lose the tap)
    const same = h.replace(/("|#)ca\d+/g, '$1ca'); // (each picture's own clip number is not a change)
    if (!was || was.h !== same || was.n !== $('pbody').childNodes.length || was.n === 0 || was.first !== $('pbody').firstChild) { $('pbody').innerHTML = h; const sc1 = $('pbody').querySelector('.pscroll'); if (sc1) sc1.scrollTop = sy0; U.panelH = { h: same, n: $('pbody').childNodes.length, first: $('pbody').firstChild }; } if (sx) { const tr1 = $('pbody').querySelector('.tray'); if (tr1) tr1.scrollLeft = sx; }
    { const k = step ? `${st.round}.${step.k}.${step.who}` : ''; if (U.atStep !== k) { U.atStep = k; panelTop(); } } // a new choice opens at its top
    if (mine && step.k === 'build') renderPreview(U.hover != null && U.bsel ? placeAt(U.hover) : null);
    lull(); fitOwn(); moreHint();
  }
  const panelTop = () => { $('pbody').scrollTop = 0; const s = $('pbody').querySelector('.pscroll'); if (s) s.scrollTop = 0; };
  function waitHtml() {
    const st = U.st, step = st.step;
    let h = ''; // the line above already says who is deciding what
    // online: everybody the game is waiting on, and (after a long wait) a way to hand a person's seat to a bot
    const ws = U.net && (step || (watching() && RAW.step)) ? waiters() : [], hs = ws.filter(s => CG.isHuman(st, s));
    if (hs.length) {
      const k = st.round + ':' + RAW.step.k + ':' + hs.join(); if (U.waitKey !== k) { U.waitKey = k; U.waitSince = Date.now(); }
      const long = !watching() && Date.now() - U.waitSince > 60e3;
      h += `<div class="sec" id="waitOn"><b>Waiting on ${hs.map(s => `<span style="color:${seatCol(s)}">${esc(P(s).name)}</span>`).join(' and ')}</b><br><span class="small muted">${esc(P(hs[0]).name)} ${esc(waitWhat(CG.stepFor(RAW, hs[0])))}</span>${long ? hs.map(s => `<br><button class="btn sm" data-a="tobot" data-s="${s}" style="margin-top:6px">Give ${esc(P(s).name)}'s seat to a bot</button>`).join('') : ''}</div>`;
      if (!long) setTimeout(() => { if (U.waitKey === k && !busy()) renderPanel(); }, 61e3);
    } else if (U.net && step && step.who !== you()) h += `<div class="sec small muted" id="waitOn">${esc(P(step.who).name)} (a bot) ${esc(waitWhat(step))}</div>`;
    if (step && st.round) { const r = Tl.ROUND[Tl.phase(step.k)]; if (r) h += `<div class="sec small"><b>${esc(r[1])}.</b> ${esc(r[2])}</div>`; }
    const skip = `<div class="row" style="margin:0 0 ${phone() ? 6 : 10}px"><button class="btn sm" data-a="skip">Skip ▸▸</button><button class="btn sm ghost" data-a="log">Log</button></div>`;
    h = phone() ? skip + h : h + skip; // (a phone shows only the top of this box beside the board)
    if (/^(supply|announce)$/.test((step || {}).k) && (st.voted || []).length) h += `<div class="sec"><h3>The votes</h3><div class="trips">${st.voted.map(v => tripRow(v.mid, step.k === 'announce' && st.sup ? { right: packsH(st.sup.was[v.mid] || 0) } : null)).join('')}</div></div>`;
    else if ((step || {}).k === 'commit') h += `<div class="sec"><h3>The trips</h3><div class="trips">${st.trips.map(m => tripRow(m, { right: packsH(st.sup.give[m] || 0) })).join('')}</div></div>`;
    const lines = phone() ? [] : st.log.filter(l => l.r === st.round && l.big).slice(-4).reverse(); // a phone has Log for these
    if (lines.length) h += `<div class="sec">${lines.map(l => `<div class="small" style="margin:3px 0;color:#f0e6cc;${l.s ? `border-left:3px solid ${seatCol(l.s)};padding-left:6px` : ''}">${esc(clip(l.text, phone() ? 10 : 14))}</div>`).join('')}</div>`;
    return h;
  }
  // for somebody who watches: whose colony is on the screen, and a tap to look at another
  function watchBar() {
    return `<div id="watchBar"><b title="You are watching. Cards in hand, secret goals and unread people stay hidden until the end">👁 Watching</b>${SEATS.map(s => `<button class="btn sm${s === me() ? ' on' : ''}" data-a="watchsee" data-s="${s}" aria-pressed="${s === me()}" style="color:${seatCol(s)}">${esc(shortNm(s))}</button>`).join('')}</div>`;
  }
  const clip = (t, n) => { const w = String(t).split(/\s+/); return w.length > n ? w.slice(0, n).join(' ') + '…' : t; };
  function waitWhat(step) {
    return ({ wake: step.open ? 'is choosing who wakes with them.' : 'is choosing who wakes.', place: 'is placing their starting buildings.', nominate: 'is picking who runs for President.', law: 'is choosing a law.', order: 'is reading the AI\'s private order.', recommend: 'is picking a mission to back.', draft: 'is playing a card.', supply: 'is saying which places get supplies.', announce: 'is choosing which trips go.', commit: 'is secretly picking who goes where.', market: 'is trading.', answer: 'has an offer to answer.', reply: 'is handing out what HALCYON does.', hurt: 'is choosing who gets hurt.', sabotage: 'is out doing night work.', find: 'found something.', meet: 'met survivors out on the ice.', grant: 'is handing out land.', perk: 'is choosing a gift.', side: 'is picking a side for a secret goal.', hit: 'is picking who the Volcano hits.', give: 'is settling a tie for a prize.', claim: 'is picking a prize.', build: 'is building.', approve: 'is weighing a metal request.', punish: 'is picking who to blame for the shortage.' })[step.k] || 'is deciding.';
  }
  const btn = (a, t, extra, cls) => `<button class="btn opt${cls ? ' ' + cls : ''}" data-a="${a}" ${extra || ''}>${t}</button>`;
  // an option button: its name, and its chips (what it does, by the rules); hover shows its seat forecast
  const optB = (a, ck, title, extra, cls, more) => { const m = more || [], sp = U.st.step, paid = c => a === 'punish' && c.t === 'res' && !c.pot && c.s === sp[ck] && c.k === sp.res && c.n < 0 && m.some(x => / pays? /.test(x.t)), L = chipLines((chipsNow()[ck] || []).filter(c => !(c.z && a === 'law') && !paid(c))); // (the blamed one pays once: it is said once)
    if (m.length && m[0].c === '♥') L.out = L.out.filter(l => l.t !== 'Nothing changes'); else if (m.length) for (const l of L.out) if (l.t === 'Nothing changes') l.t = 'But right now that does nothing'; if (a === 'claim') L.out = L.out.filter(l => l.t !== 'Nothing changes' && l.t !== 'But right now that does nothing'); L.out = L.out.filter(l => !m.some(x => x.t === l.t)); if (a === 'law') L.rest = L.rest.filter(x => x.replace(/<[^>]*>/g, '').trim() !== '⚖'); return tellOpt(`<button class="btn opt${cls ? ' ' + cls : ''}" data-a="${a}" data-ck="${ck}" ${extra || ''}><span class="t">${title}</span>${m.map(tellL).join('')}${m.length && !L.out.length && !L.rest.length ? '' : chipTell(L)}</button>`, m.concat(L.out)); };
  const optT = (a, title, lines, extra) => tellOpt(`<button class="btn opt" data-a="${a}" ${extra || ''}><span class="t">${title}</span>${lines.map(tellL).join('')}</button>`, lines);
  const who = s => `<b style="color:${seatCol(s)}">${esc(nm(s))}</b>`;
  const whoS = s => `<b style="color:${seatCol(s)}" title="${esc(P(s).name)}">${esc(shortNm(s))}</b>`;
  // someone in the pods: their job and strength. Asleep, nobody knows whose side they are on, so nothing here hints at it
  function wcard(id, sel, opts) {
    const st = U.st, c = CG.cand(st, id); if (!c) return '';
    const k = kn(c), ch = (chipsNow()[id] || []).filter(x => x.t === 'res'), col = k ? X.tracks[c.loyal].color : '#7f8b92';
    return `<button class="wcard${sel ? ' on' : ''}${opts && opts.fixed ? ' fixed' : ''}" ${opts && opts.fixed ? '' : `data-a="wpick" data-cid="${id}"`} style="--k:${k ? col : '#53616a'}" title="${esc(c.name)}: ${esc(X.specs[c.spec].name)}, strength ${c.skill}">
      ${faceSvg(c, col)}<b>${esc(c.name.split(' ')[0])}</b><span class="jb">${X.specs[c.spec].icon} ${X.specs[c.spec].name}</span><span class="str">Strength ${pipsH(c.skill)}</span>${k ? sideH(c) : ''}${opts && opts.tag ? `<span class="wt">${opts.tag}</span>` : ''}${opts && opts.fixed && !opts.tag ? '' : `<span class="cubet tl">${esc(Tl.cand(st, me(), id))}</span>`}${ch.length ? chipsH(ch) : ''}</button>`;
  }
  // they are up: now you learn whose side they are on
  const wokeHtml = cs => cs.map(c => `<div class="woke">${faceSvg(c, X.tracks[c.loyal].color)}<div><b>${esc(c.name.split(' ')[0])}</b> <span class="small">${X.specs[c.spec].icon} ${X.specs[c.spec].name} ${pipsH(c.skill)}</span><br>${zealH(c) || sideH(c)} <span class="small${Tl.mind(U.st, c).near.length ? ' warnz' : ''}">${esc(Tl.mind(U.st, c).t)}</span></div><span data-a="bel" data-cid="${c.id}">${belSvg(c, 1)}</span></div>`).join('') + (cs.length ? `<div class="wrow"><span>Tap a shape to see it big.</span>${whyB(['side'])}</div>` : '');
  function wakeHtml(step) {
    const st = U.st;
    if (!U.wsel || U.wselKey !== st.round + ':' + step.opts.join()) { U.wselKey = st.round + ':' + step.opts.join(); U.wsel = step.open ? step.cur.slice() : CG.autoPicks(st, me(), step.opts, step.n, null); }
    if (U.wjobKey !== U.wselKey) { U.wjobKey = U.wselKey; U.wjob = {}; } for (const id of Object.keys(U.wjob)) if (U.wsel.indexOf(id) < 0) delete U.wjob[id];
    const metal = P(me()).stash.metal, spent = Object.keys(U.wjob).length * X.wakeAs;
    let h = `<div class="sec"><h3>Pods open: wake ${step.n} of ${step.opts.length}</h3><p class="small">You learn whose side they are on when they wake. You have ${CG.awake(st, me()).length} people, and can have ${X.game.cap}.</p><div class="wline">${step.opts.map(id => wcard(id, U.wsel.indexOf(id) >= 0)).join('')}</div>`;
    if (step.ai) h += `<p class="small" style="color:var(--ai)">◉ HALCYON adds one: it ${esc(step.ai.why)}.</p><div class="wline">${wcard(step.ai.cid, true, { fixed: 1, tag: '◉' })}</div>`;
    // wake them as somebody: free as a Civilian, or with a job for metal
    h += `<h3 id="wjobs">Wake them as…</h3><p class="small">Waking a Civilian is free, and they can go on a trip at once, but somebody with a job counts for more there. They can learn a job in a building later. A job now costs ${X.wakeAs} metal. You have ${metal - spent}${spent ? ` left` : ''}. ${whyB(['train'])}</p>${U.wsel.map(id => { const c = CG.cand(st, id); if (!c) return ''; if (c.spec !== 'civilian') return `<p class="small"><b>${esc(c.name.split(' ')[0])}</b> is ${aN(X.specs[c.spec].name)} ${X.specs[c.spec].icon} ${esc(X.specs[c.spec].name)} already: free.</p>`; return `<div class="wjob"><b>${esc(c.name.split(' ')[0])}</b>${['civilian'].concat(X.SPECS).map(sp => { const on = (U.wjob[id] || c.spec) === sp, no = sp !== 'civilian' && !on && metal - spent + (U.wjob[id] ? X.wakeAs : 0) < X.wakeAs; return `<button class="jb2${on ? ' on' : ''}" data-a="wjob" data-cid="${id}" data-spec="${sp}"${no ? ' disabled' : ''} title="${esc(X.specs[sp].name)}${sp === 'civilian' ? ': free' : `: ${X.wakeAs} metal`}"><i>${X.specs[sp].icon}</i><small>${esc(X.specs[sp].name)}</small></button>`; }).join('')}</div>`; }).join('')}`;
    const picks = U.wsel.map(id => CG.cand(st, id)).filter(Boolean), anyCiv = picks.some(c => c.spec === 'civilian'), jobs = picks.length && anyCiv ? `<button class="btn jobline" data-a="wjobs"><span>${picks.map(c => { const s = X.specs[U.wjob[c.id] || c.spec]; return `${esc(c.name.split(' ')[0])}: ${s.icon} ${esc(s.name)}`; }).join(', ')}</span><b>${spent || metal >= X.wakeAs ? 'Change jobs' : 'No metal for jobs'}</b></button>` : '';
    return footH(h + '</div>', `${jobs}<button class="btn go big" data-a="wakego"${U.wsel.length === step.n ? '' : ' disabled'}>Wake ${U.wsel.length === step.n ? 'them' : U.wsel.length + '/' + step.n}${spent ? ` (−${spent} metal)` : ''}</button>`);
  }
  // before an election: one of your people for every side you have somebody on. How many voters stand near each is counted; how far
  // they would get is not said, because it hangs on whom the others put up
  function runHtml(step) {
    const st = U.st, ks = TR.filter(k => step.opts[k]), key = `${st.seed}.${st.round}`;
    if (!U.runs || U.runs.key !== key || ks.some(k => step.opts[k].indexOf(U.runs.on[k]) < 0)) { U.runs = { key, on: Object.fromEntries(ks.map(k => [k, CG.bestRun(st, me(), k)])) }; }
    const on = U.runs.on;
    const all = Object.values(st.col).filter(c => c.state === 'awake').map(c => ({ c, p: CG.spot(CG.seenBel(st, c, me())) })), sc = 84 / Math.max(3, ...all.map(x => Math.hypot(...x.p))), mine = ks.map(k => on[k]), tg = tagsOf(mine), used = [], nearN = id => CG.nearVoters(st, id, me()), was = st.pres && st.pres.line;
    // moderate, firm or strong: in which third of the whole colony they are, by how far from the middle they stand
    const ds = all.map(x => Math.hypot(...x.p)).sort((a, b) => a - b), howFar = c => { const d = Math.hypot(...all.find(x => x.c.id === c.id).p); return CG.hard(st, c) ? '🔒 zealot' : d <= ds[Math.floor(ds.length / 3)] ? 'moderate' : d <= ds[Math.floor(2 * ds.length / 3)] ? 'firm' : 'strong'; };
    const dot = x => { const r = mine.indexOf(x.c.id) >= 0, a0 = x.p[1] * sc, b0 = -x.p[0] * sc, [X0, Y0] = (r ? aside(used, a0, b0, 18.5) : [a0, b0]).map(v => v.toFixed(1)); return `<circle cx="${X0}" cy="${Y0}" r="${r ? 9 : 4}" fill="${seatCol(x.c.owner)}" fill-opacity="${r || x.c.owner === me() ? 1 : .55}" stroke="${r ? '#fff' : '#0a141d'}" stroke-width="${r ? 2 : 1}"/>${r ? `<text x="${X0}" y="${Y0}" font-size="7.5" font-weight="800" fill="#10161a" text-anchor="middle" dominant-baseline="central">${esc(tg[x.c.id])}</text>` : ''}`; };
    const row = k => `<h3 style="color:${X.tracks[k].color}">${X.tracks[k].icon} Your ${X.tracks[k].name} person</h3><div class="rnrs">${step.opts[k].map(id => { const c = st.col[id], o = on[k] === id; return `<button class="rnr${o ? ' on' : ''}" data-a="runsel" data-k="${k}" data-cid="${id}" aria-pressed="${o}" style="--k:${X.tracks[k].color}">${faceSvg(c, X.tracks[k].color)}<span><b>${esc(c.name.split(' ')[0])}</b><small>${howFar(c)}</small><small>☺ ${nearN(id)} near</small>${(i => i < 0 ? '' : `<small class="gd">${i ? `came ${i < 4 ? NTHS[i + 1] : i + 1 + 'th'}` : 'won'}</small>`)(was ? was.findIndex(x => x.cid === id) : -1)}</span></button>`; }).join('')}</div>`;
    return footH(`<div class="sec runp"><div class="runw"><div>${ks.map(row).join('')}</div><div class="runm">${compass(all.sort((a, b) => mine.indexOf(a.c.id) - mine.indexOf(b.c.id)).map(dot).join(''))}<p class="tiny muted">Everybody votes for whoever is closest. Dots are voters: ${SEATS.map(s => `<b style="color:${seatCol(s)}">${esc(shortNm(s))}</b>`).join(' ')}</p></div></div></div>`, `<button class="btn go big rungo" data-a="rungo">Put up ${esc(ks.map(k => st.col[on[k]].name.split(' ')[0]).join(', '))}</button>`);
  }
  // after round 3: your secret goal's side, hidden from everyone else
  function sideHtml(step) {
    const g = CG.goalProgress(U.st, me()), G = X.goals[step.goal];
    const opt = sd => optT('side', sd === 'ai' ? '◉ HALCYON\'s side' : '⚑ Our own side', [{ c: '🎯', t: `Count this: ${G[sd].text}. You have ${g.n[sd]} now`, why: ['goal'] }, { c: '★', good: 1, t: G[sd].steps.map((t, i) => `${t} pays ${X.goalPts[i]}`).join(', '), why: ['goal'] }], `data-v="${sd}"`);
    return `<div class="sec"><h3>🎯 Your secret goal: ${esc(G.name)}. Pick its side</h3>${opt('ai')}${opt('planet')}</div>`;
  }
  // a trip's prizes: each a card's extra, a full success's bonus or a find
  // (what a card did before the roll, such as less danger or a reroll, is done already, so it is not named here)
  const prizeWords = p => (p.cards || []).map(id => CG.cardDef(id).text.split(', ').filter(t => !/^(more danger|less danger|reroll the lowest die)$/.test(t)).join(', ').replace(/ if a miner went$/, '')).concat(Object.keys(p.bonus || {}).map(k => `+${p.bonus[k]} ${RESW[k]}`), p.find ? ['A find'] : []);
  // what a prize means to you, where the numbers do not already say it
  const prizeMore = p => { const r = {}, st = U.st; for (const id of p.cards) { const x = CG.cardDef(id).fx.research || {}; for (const k of Object.keys(x)) r[k] = (r[k] || 0) + x[k]; }
    return Object.keys(r).map(k => ({ c: X.research[k].icon + '+' + r[k], t: `You have ${P(me()).research[k]} ${X.research[k].full} now. It buys tech`, why: ['science'] })).concat(p.find ? [{ c: '◆', t: 'You open it, then keep it, sell it or share it', why: ['find'] }] : []); };
  const NTH = ['1st', '2nd', '3rd', '4th'];
  // two leaders sent just as many: the President says who picks first
  function giveHtml(step) {
    const L = X.locs[step.loc], left = (step.prizes || [step]).filter(p => !p.to);
    return `<div class="sec"><h3>★ A tie at ${esc(L.name)}: ${left.length === 1 ? 'who gets the last prize' : `who picks ${step.place > 1 ? 'next' : 'first'}`}?</h3><div class="box small">${left.map(p => `<div>★ ${esc(prizeWords(p).join(' and '))}</div>`).join('')}</div>${step.opts.map(o => optB('give', o, `${o === me() ? 'You' : who(o)} ${left.length === 1 ? (o === me() ? 'get it' : 'gets it') : (o === me() ? 'pick' : 'picks') + (step.place > 1 ? ' next' : ' first')}`, `data-v="${o}"`)).join('')}</div>`;
  }
  // your turn to pick a prize: who sent how many, what is gone and what is left
  function claimHtml(step) {
    const L = X.locs[step.loc], s0 = me(), l = Object.keys(step.crew).sort((a, b) => (step.line.indexOf(a) + 1 || 9) - (step.line.indexOf(b) + 1 || 9) || step.crew[b] - step.crew[a]);
    return `<div class="sec"><h3>★ ${esc(L.name)}: pick a prize</h3><div class="pline">${l.map((s, i) => `<span class="${s === s0 ? 'me' : ''}" style="--k:${seatCol(s)}"><b>${i + 1}</b> ${s === s0 ? 'You' : esc(shortNm(s))} <small>strength ${step.crew[s]}</small></span>`).join('')}</div>
      ${step.prizes.map((p, i) => p.to ? `<div class="box small muted">${p.to === s0 ? 'You' : esc(shortNm(p.to))} took ${esc(prizeWords(p).join(' and '))}</div>` : optB('claim', 'z' + i, esc(prizeWords(p).join(' and ')), `data-v="${i}"`, '', prizeMore(p))).join('')}</div>`;
  }
  // the opening sheet's body: who woke with you, the line-up to pick 3 from, and the standing they give you
  function openBody(step) {
    const st = U.st, s0 = me(), sure = Object.values(st.col).filter(c => c.owner === s0 && c.woke === 0 && step.opts.indexOf(c.id) < 0 && c.id !== step.ai.cid);
    const picks = U.wsel || step.cur, crew = sure.concat([st.col[step.ai.cid]]).concat(picks.map(id => CG.cand(st, id))).filter(Boolean);
    const tr = {}; for (const k of TR) tr[k] = X.start.base + crew.filter(c => kn(c) && c.loyal === k).length;
    return `<div class="wline">${sure.map(c => wcard(c.id, true, { fixed: 1 })).join('')}${wcard(step.ai.cid, true, { fixed: 1, tag: '◉' })}</div>
      <p class="small" style="margin:3px 0">Up already. <span style="color:var(--ai)">◉ ${esc(st.col[step.ai.cid].name.split(' ')[0])}: HALCYON ${esc(step.ai.why)}</span></p>
      <h3 style="font-size:15px">Pick ${step.n}: ${picks.length}/${step.n}</h3><div class="wline">${step.opts.map(id => wcard(id, picks.indexOf(id) >= 0)).join('')}</div>
      <p class="small">Standing now, from who is loyal to what. The 3 you pick add 1 each: you find out where when they wake.</p><div class="stline">${TR.map(k => `<span style="color:${X.tracks[k].color}">${X.tracks[k].icon} ${X.tracks[k].name} ${tr[k]}</span>`).join(' ')}</div>`;
  }
  function stepHtml(step) {
    const st = U.st, k = step.k, s0 = me(), p = P(s0);
    let h = '';
    if (k === 'wake') return wakeHtml(step);
    if (k === 'supply') return supplyHtml(step);
    if (k === 'announce') return announceHtml(step);
    if (k === 'commit') return commitHtml(step);
    if (k === 'market') return marketHtml(step);
    if (k === 'answer') return answerHtml(step);
    if (k === 'side') return sideHtml(step);
    if (k === 'nominate') return runHtml(step);
    if (k === 'give') return giveHtml(step);
    if (k === 'claim') return claimHtml(step);
    if (k === 'place') {
      if (!U.bsel || step.need.indexOf(U.bsel) < 0) U.bsel = step.need[0];
      h += `<div class="sec"><h3>Place your start</h3>${step.need.map(b => btn('pickb', `<span class="t">${B[b].glyph} ${esc(B[b].name)}</span><span class="chips">${Object.keys(B[b].make).map(k => `<i class="chip up pot">${resIco(k)}+${B[b].make[k]}</i>`).join('')}<i class="chip dn aeth">Æ+${B[b].aeth}</i><i class="chip info">${B[b].size.join('×')}</i></span>`, `data-b="${b}"`, U.bsel === b ? 'on' : '')).join('')}
        </div><div id="prev"></div>`;
      return footH(h, '<div class="row"><button class="btn" data-a="rot">↻ Rotate</button></div>');
    }
    if (k === 'law') {
      h += `<div class="sec"><h3 title="Pass one of the ruling faction's laws: it binds everyone until the next election">⚖ ${trI(st.ruling)} law</h3>${Tl.judge(st, me(), st.ruling).map(tellL).join('')}${step.opts.map(id => { const l = lawDef(id); return optB('law', id, esc(l.name), `data-id="${id}"`, '', [{ c: '⚖', t: l.text.replace(/\.$/, ''), why: ['law'] }]); }).join('')}</div>`;
      return h;
    }
    if (k === 'order') {
      const o = st.order;
      h += `<div class="sec"><h3>HALCYON's private order</h3><div class="box" style="border-color:var(--ai);font-family:var(--serif);font-style:italic">“${esc(CG.orderText(st, o))}”</div>
        ${optB('order', 'obey', 'Obey', 'data-c="obey"')}${optB('order', 'change', 'Soften it', `data-c="change" title="${esc(CG.orderText(st, o, 'change'))}"`)}${optB('order', 'defy', 'Defy', 'data-c="defy"')}${optB('order', 'expose', 'Expose it', 'data-c="expose" title="tell the colony: you also draw a truth card"')}</div>`;
      return h;
    }
    if (k === 'recommend') {
      h += `<div class="sec">${step.opts.map(m => missionCard(m, { a: 'rec', key: m })).join('')}</div>`;
      return h;
    }
    if (k === 'draft') return draftHtml(step);
    if (k === 'hurt') {
      h += `<div class="sec"><h3>⚠ Accident: who is hurt?</h3>${step.pool.slice().sort((a, b) => ownH(a) - ownH(b)).map(cid => { const c = st.col[cid]; return optT('hurt', `<span style="color:${seatCol(c.owner)}">${esc(c.name.split(' ')[0])} (${esc(nm(c.owner))})</span> ${sideH(c)}<span class="c"> ${esc(X.specs[c.spec].name)}, skill ${c.skill}</span>${c.health < 2 ? ' <span class="w">dies</span>' : ''}`, Tl.reactions(st, me(), cid), `data-cid="${cid}"`); }).join('')}</div>`;
      return h;
    }
    if (k === 'sabotage') {
      h += `<div class="sec"><h3>Night work: switch one off</h3>${safeH()}${CG.foes(st, s0).map(s => `<p class="small" style="color:${seatCol(s)};margin:6px 0 2px"><b>${esc(P(s).name)}</b></p>` + CG.blds(st, s).map(b => btn('sab', `<span class="t">${B[b.id].glyph} ${esc(B[b.id].short)}</span>`, `data-iid="${b.iid}"`)).join('')).join('')}</div>`;
      return h;
    }
    if (k === 'find') {
      const f = X.finds[step.tier].find(x => x.id === step.id);
      h += `<div class="sec"><h3>A find: ${esc(f.name)}</h3><div class="box small" style="font-family:var(--serif)">${esc(clip(f.text, phone() ? 10 : 18))}</div>
        ${optB('find', 'keep', 'Keep it quiet', 'data-c="keep"')}${optB('find', 'sell', 'Sell it', 'data-c="sell"')}${optB('find', 'share', 'Show the colony', 'data-c="share"')}</div>`;
      return h;
    }
    if (k === 'meet') {
      const g = X.survivors.find(x => x.id === step.sid);
      h += `<div class="sec"><h3>Survivors: ${esc(g.name)}</h3><div class="box small" style="font-family:var(--serif)">${esc(clip(g.text, 18))}</div>
        ${optB('meet', 'home', 'Bring them home', 'data-c="home"')}${optB('meet', 'leave', 'Leave them', 'data-c="leave"')}</div>`;
      return h;
    }
    if (k === 'grant') {
      h += `<div class="sec"><h3>★ Grant ${step.n} plots</h3>${SEATS.map(s => optB('grant', s, `<span style="color:${seatCol(s)}">${esc(shortNm(s))}</span>`, `data-s="${s}"`)).join('')}</div>`;
      return h;
    }
    if (k === 'perk') {
      h += `<div class="sec"><h3>Pick a blueprint</h3><div class="card3">${step.opts.map(id => `<button class="pk" data-a="perk" data-id="${id}"><b>${esc(X.perks[id].name)}</b><span>${esc(X.perks[id].text)}</span></button>`).join('')}</div></div>`;
      return h;
    }
    if (k === 'build') return buildHtml(step);
    if (k === 'approve') {
      h += `<div class="sec"><h3>▣ ${esc(P(step.for).name)} asks ${step.n} metal</h3><p class="small">Pot: ${st.pot.metal}</p>${optB('approve', 'yes', 'Approve', 'data-ok="1"')}${optB('approve', 'no', 'Refuse', 'data-ok="0"')}</div>`;
      return h;
    }
    if (k === 'punish') {
      h += `<div class="sec"><h3>${esc(X.res[step.res].name)} short by ${step.n}: blame?</h3>
        ${(step.opts || []).length === 1 ? safeH() : ''}${step.opts && step.opts.indexOf('low') < 0 ? '' : optB('punish', 'low', `${whoS(step.low)} ${step.low === s0 ? '' : standH(step.low)} <span class="c">made least (${P(step.low).made[step.res]})</span>`, 'data-p="low"', '', Tl.blame(st, me(), step, 'low'))}
        ${step.opts && step.opts.indexOf('high') < 0 ? '' : optB('punish', 'high', `${whoS(step.high)} ${step.high === s0 ? '' : standH(step.high)} <span class="c">used most (${P(step.high).use[step.res]})</span>`, 'data-p="high"', '', Tl.blame(st, me(), step, 'high'))}</div>`;
      return h;
    }
    if (k === 'reply') {
      h += `<div class="sec"><h3>◉ HALCYON ${step.gift ? 'gives a reward' : `answers: ${esc(X.events[step.key].ai.name)}`}</h3><div class="box facts">${Tl.reply(st, me(), step).map(l => `<div class="wrow${l.good ? ' good' : l.bad ? ' bad' : ''}"><i class="ti">${l.c}</i><span>${esc(l.t)}</span>${whyB(l.why)}</div>`).join('')}</div><h3>${step.gift ? 'Who gets it?' : 'Who does it hit?'}</h3>${step.gift ? '' : safeH()}${step.opts.map(o => optT('reply', o.split('.').map(x => who(x) + ' ' + standH(x)).join(' + '), Tl.hit(st, me(), step, o), `data-to="${o}"`)).join('')}</div>`;
      return h;
    }
    if (k === 'hit') {
      const E = X.events[step.key];
      h += `<div class="sec"><h3>${cubeH(step.cubes[0], 'oc')}${cubeH(step.cubes[1], 'oc')} ${esc(E.planet.name)}</h3><div class="box facts">${Tl.bite(st, me(), step).map(l => `<div class="wrow${l.good ? ' good' : l.bad ? ' bad' : ''}"><i class="ti">${l.c}</i><span>${esc(l.t)}</span>${whyB(l.why)}</div>`).join('')}</div><h3>Who does it hit?</h3>${safeH()}${step.opts.map(o => optT('hit', o.split('.').map(x => who(x) + ' ' + standH(x)).join(' + '), Tl.hit(st, me(), step, o), `data-to="${o}"`)).join('')}</div>`;
      return h;
    }
    return `<div class="sec">…</div>`;
  }
  // the draft: your hand as cards. A card's top is its colour (the job); it says where it sends people and what
  // that mission pays. Play one; the rest of your hand goes to the next leader.
  function draftHtml(step) {
    const st = U.st, hand = st.draft.hands[me()] || [], cm = chipsNow();
    // a card, like a card: its colour and name on top, a picture of the place, then what it does. What matters most is on
    // it in words and chips (its extra and push, your share, the danger, who hands out the extras, the cube); the rest is
    // in the tooltip and behind Why?, or all of it with "Show everything". A mixed card has two ends: tap one to play it.
    const key = x => x.t === 'risk' || x.t === 'land' || (x.t === 'res' && !x.pot), own = x => x.t === 'fx' || x.t === 'push' || x.t === 'research';
    const votesFor = c => !X.ends(CG.cardDef(c.id) || c).some(l => (st.tower || []).some(t => t.loc === l)) ? '' : X.ends(CG.cardDef(c.id) || c).map(l => (st.tower || []).filter(t => t.loc === l).length).map((n, i, a) => `${a.length > 1 && i ? '· ' : ''}${n} vote${n === 1 ? '' : 's'}`).join(' ') + ' so far';
    const cards = hand.map(c => {
      const cd = CG.cardDef(c.id) || {}, ends = X.ends(cd), J = l => X.jobs[X.locs[l].job], mix = ends.length > 1;
      const chs = l => cm[l === c.loc ? c.id : c.id + '@' + l] || [];
      const end = l => {
        const ch = chs(l), rest = ch.filter(x => !own(x)), tc = Tl.card(st, me(), c.id, l), q = tc.cube;
        return `<span class="loc">${mix ? cubeH(X.locs[l].job, 'cube dc ji') : ''}${esc(X.locs[l].name)}</span>${suitsH(CG.mdef(X.locs[l].mid).id, 1)}${chipsH(U.dAll ? rest : rest.filter(x => key(x)))}<span class="cubet${q.good === 2 ? ' good' : q.last ? ' bad' : ''}">${esc(mix ? q.brief : q.t)}${tc.low.length && !mix ? '. <b>The pot needs this!</b>' : ''}</span>`;
      };
      const tip = l => { const t = chs(l).filter(x => !key(x) && !own(x)).map(x => (chipsH([x], '').match(/title="([^"]*)"/) || [])[1]).filter(Boolean).join('; '); return `${esc(cd.name || '')}: ${esc(J(l).name)} (${J(l).word}) at ${esc(X.locs[l].name)}${t ? '. Also: ' + t : ''}`; };
      const why = l => U.whys.push(Tl.cardLines(st, me(), c.id, chipLines(chs(l)).out, l)) - 1;
      const play = l => `data-a="draft" data-card="${c.id}" data-loc="${l}" title="${tip(l)}"`;
      const head = `<span class="top">${mix ? '' : cubeH(c.job, 'cube dc ji')}<span class="cn">${esc(cd.name || '')}</span></span>${CG_ART(...ends)}<span class="does">${chipsH(chs(c.loc).filter(own))}</span><span class="takes"><small>${votesFor(c)}</small></span>`;
      const k = `--k:${J(ends[0]).color};--k2:${J(ends[ends.length - 1]).color}`;
      if (!mix) return `<div class="dcw"><button class="whyb corner" data-a="whys" data-k="${why(c.loc)}">Why?</button><button class="dcard opt" ${play(c.loc)} data-job="${c.job}" style="${k}">${head}${end(c.loc)}</button></div>`;
      return `<div class="dcw"><button class="whyb corner" data-a="whys" data-k="${why(ends[0])}">Why?</button><div class="dcard mix" data-a="ends" data-card="${c.id}" data-job="${c.job}" style="${k}">${head}<span class="ends">${ends.map(l => `<button class="end opt" ${play(l)} data-job="${X.locs[l].job}" style="--k:${J(l).color}">${end(l)}</button>`).join('<i class="or">or</i>')}</span></div></div>`;
    }).join('');
    return `<div class="sec">${advH()}<div class="dhand">${cards}</div><p class="small passto" title="play ${step.pass} of ${step.of}; the rest of your hand goes to ${esc(nm(step.to))}">${phone() ? "" : "Rest "}→ ${whoS(step.to)} · <a href="#" data-a="dall" style="color:var(--gilt)">${U.dAll ? 'Less' : phone() ? 'All' : 'Show everything'}</a></p></div>`;
  }
  function buildHtml(step) {
    const st = U.st, s0 = me(), p = P(s0);
    let h = '';
    if (U.replacing && st.B[U.replacing] && U.bsel) { const o = B[st.B[U.replacing].id], back = Math.floor(o.cost / 2); h += `<div class="box small" style="border-color:#ff8a6a;margin-bottom:8px">Replacing your <b>${esc(o.short)}</b> with ${aN(B[U.bsel].short)} <b>${esc(B[U.bsel].short)}</b>: you get ${back} metal back and ${payTxt(CG.costOf(st, s0, U.bsel), back)}. Tap a lit plot over the old spot.</div>`; }
    if (U.bsel) h += `<div id="prev" style="display:none;margin:0 0 8px"></div>`;
    // what you hold to spend is in the top bar; the tech tree goes first when you can afford something on it
    // (only what you can learn now is written out; the whole tree is one tap away)
    const can = X.TECHS.filter(id => !CG.techWhy(st, s0, id)), whole = '<button class="btn sm" data-a="techtree">⚛ Tech tree</button>';
    const sci = can.length ? `<div class="sec"><h3>⚛ You can learn ${whyB(['tree'])}</h3><div class="ttree now">${can.map(id => { const T = X.techs[id], R = X.research[T.kind]; return `<button class="tt can" data-a="tech" data-id="${id}" style="--k:${R.color}"><b>${esc(T.name)}<i>${CG.techCost(st, s0, id)}${R.icon}</i></b><span>${esc(T.text)}</span></button>`; }).join('')}</div>${whole}</div>` : '';
    h += sci + `<div class="sec">${treeHtml()}</div>`;
    if (!can.length) h += `<div class="row">${whole}</div>`;
    const wd = st.flags['req' + s0];
    const wn = st.law && st.law.id === 'freetrade' ? 3 : 2, rc = st.cz.supply && st.cz.supply !== s0 && !(st.law && st.law.id === 'freetrade') ? st.cz.supply : null;
    h += `<div class="row">${btn('withdraw', `<span class="t">Ask the pot</span>${chipsH([{ t: 'res', s: s0, k: 'metal', n: Math.min(wn, st.pot.metal) }].concat(rc ? [{ t: 'awarder', s: rc, cz: 'supply', metal: 1 }] : []))}`, (wd || !st.pot.metal ? 'disabled ' : '') + `title="${wd ? 'asked already' : rc ? 'the Supply Czar (' + esc(nm(rc)) + ') decides' : 'no approval needed'} · pot ${st.pot.metal}"`)}</div>`;
    const mineB = CG.blds(st, s0);
    if (mineB.length && !U.replacing) h += `<div class="sec"><h3 style="font-size:14px" title="Scrap a building (half its metal back) or replace it in its spot">Scrap</h3><div class="bchips">${mineB.map(b => `<button class="btn chip" data-a="bmenu" data-iid="${b.iid}" title="scrap: +${Math.floor(B[b.id].cost / 2)} metal back">${B[b.id].glyph} ${esc(B[b.id].short)}<small>▣+${Math.floor(B[b.id].cost / 2)}</small></button>`).join('')}</div></div>`;
    // the Metal goal's two actions (shown only to a leader holding it): 1 metal to the AI (every 2 push the seesaw toward it), or 1 to scrub 1 Aether
    if (p.goal === 'metal') { const z = CG.dirtiest(st, s0), noM = p.stash.metal <= 0; h += `<div class="row">${btn('feed', `<span class="t">▣→◉ Feed the AI</span>${chipsH([{ t: 'res', s: s0, k: 'metal', n: -1 }])}`, (noM ? 'disabled ' : '') + 'title="give the AI 1 of your metal: every 2 push the seesaw toward the AI (counts for the Metal goal\'s AI side)"')}${btn('scrub', `<span class="t">▣→Æ Scrub</span>${chipsH([{ t: 'res', s: s0, k: 'metal', n: -1 }, { t: 'clean', s: s0, n: 1 }])}`, (noM || !st.zA[s0][z] ? 'disabled ' : '') + 'title="spend 1 metal to clear 1 Aether in your dirtiest corner (counts for the Metal goal\'s own-way side)"')}</div>`; }
    if (p.stash.goods > 0) h += `<div class="sec small" title="trade 1 goods">Swap 1 of ${p.stash.goods} trade goods ⚖ for<div class="row">${RES4.map(r => `<button class="btn sm" data-a="trade" data-r="${r}">${X.res[r].icon} ${THW[r]}</button>`).join('')}</div></div>`;
    const op = toOpen();
    return footH(h, `<div class="row">${U.bsel ? '<button class="btn" data-a="rot">↻ Rotate</button><button class="btn" data-a="unpick">✕ Put back</button>' : ''}<button class="btn go${op ? ' notyet' : ''}" data-a="donebuild"${op ? ' aria-disabled="true"' : ''}>${op && !U.bsel ? 'Done, once your land is open' : 'Done'}</button></div>`);
  }
  function treeHtml() {
    const st = U.st, s0 = me(), p = P(s0), mine = CG.awake(st, s0);
    const lines = ['o2', 'food', 'energy', 'metal', 'waste', 'science'];
    let h = `<div id="tree"><span></span><span class="th2">T1</span><span class="th2">T2</span><span class="th2" title="Tier 3 also needs a rare metal or an artifact">T3 ◆</span>`;
    const nextTop = {};
    for (const l of lines) {
      h += `<span class="lh" style="color:${LINE_COL[l]}" title="${esc(X.lines[l])}">${{ o2: X.res.o2.icon, food: X.res.food.icon, energy: X.res.energy.icon, metal: '▣', waste: 'Æ', science: '⚛' }[l] || esc(X.lines[l])}</span>`;
      for (let t = 1; t <= 3; t++) {
        const ids = X.BIDS.filter(b => B[b].line === l && B[b].tier === t);
        h += `<div style="display:flex;flex-direction:column;gap:3px">${ids.map(bid => {
          const d = B[bid], have = CG.blds(st, s0).filter(b => b.id === bid).length, why = CG.canBuild(st, s0, bid, true), miss = d.needs.filter(n => !CG.has(st, s0, n));
          const room = why === null && !CG.placements(st, s0, bid).length;
          const cls = why === null ? (room ? 'noroom' : 'can') : have ? 'have' : miss.length && !(miss.length === 1 && p.bps) && !p.bpFor[bid] ? 'lock' : 'next';
          const sub = have && why ? `✓${have > 1 ? '×2' : ''}` : room ? '⊘' : why === null ? '' : miss.length && !(miss.length === 1 && p.bps) && !p.bpFor[bid] ? '🔒' : '';
          const mk = Object.keys(d.make), o = mk.length ? `${resIco(mk[0])}+${d.make[mk[0]]}` : d.clean ? `Æ−${d.clean}` : d.shield ? '⛉' : d.lab ? '⚛' : '·';
          const fl = TR.map(k => { const fire = mine.some(c => kn(c) && c.loyal === k && d.slots.indexOf(c.spec) >= 0); return `<i class="${fire ? 'on' : ''}" style="--k:${X.tracks[k].color}" title="${X.tracks[k].name} worker: ${esc(d.lines[k][0])}${fire ? ' (you have one)' : ''}"></i>`; }).join('');
          const fit = U.fitOf && U.fitOf[bid];
          return `<button class="tb ${cls}${U.bsel === bid ? ' sel' : ''}" data-a="pickb" data-b="${bid}" title="${esc(d.name)}${why && why !== null && !have ? ': ' + esc(why) : ''}"><b>${d.glyph} ${esc(d.short)}${sub ? ' <span class="st">' + sub + '</span>' : ''}</b><span class="tl"><span class="o nu">${o}</span><span class="u nu">${d.up > 0 ? 'ϟ' + d.up : '·'}</span><span class="cost">${CG.costOf(st, s0, bid)}▣${d.tier === 3 ? '◆' : ''}</span></span><span class="fl">${fl}</span>${fit ? `<span class="fit">${fit}</span>` : ''}</button>`;
        }).join('')}</div>`;
      }
    }
    return h + '</div>';
  }

  // ---------- one click handler for everything with data-a ----------
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
    if (el.closest('#grid')) return; // the grid has its own handler
    e.preventDefault();
    const a = el.dataset.a, st = U.st;
    Snd.unlock();
    switch (a) {
      case 'math': mathSheet(el.dataset.mid); return;
      case 'why': case 'whys': case 'whymore': case 'whyx': tapWhy(el); return;
      case 'techtree': techSheet(); return;
      case 'techinfo': { const T = X.techs[el.dataset.id], w = CG.techWhy(st, me(), el.dataset.id); caption(`<b>${esc(T.name)}</b>: ${esc(T.text)} ${w ? `<span class="muted">(${esc(w)})</span>` : '<span class="muted">(learn it in the Build step)</span>'}`, '', 4); return; }
      case 'rival': showCard('r', el.dataset.s); return;
      case 'own': ownSheet(); return;
      case 'wjobs': { const e = $('wjobs'), b = e && (e.closest('.pscroll').scrollHeight > e.closest('.pscroll').clientHeight + 4 ? e.closest('.pscroll') : $('pbody')); if (e) b.scrollTop += (e.getBoundingClientRect().top - b.getBoundingClientRect().top) / (U.z || 1) - 4; return; }
      case 'log': logSheet(); return;
      case 'skip': U.speed = 4; skipBeats(); caption('Skipping ahead at 4×. Tap the speed button to slow down.'); try { localStorage.setItem('cg:speed', '4'); } catch (er) { /* blocked */ } render(); return;
      case 'endsheet': U.ended = false; endGame(); return;
      case 'tobot': if (U.net) { const s2 = el.dataset.s; modal({ dismiss: 1, html: `<h2>Give ${esc(P(s2).name)}'s seat to a bot?</h2><p>${esc(P(s2).name)} has been quiet a long while. A bot plays their colony from here on, so the game goes on. They can't take it back.</p>`, btns: [{ id: 'no', t: 'Wait longer' }, { id: 'yes', t: 'A bot takes it', go: 1 }], on: { yes: () => netToBot(s2) } }); } return;
      case 'watchsee': if (watching()) { U.net.seat = el.dataset.s; VIEW = null; U.sshow = null; U.disp = {}; U.selC = null; Snd.play('tap'); render(); } return;
      case 'pause': pause(); return;
      case 'tourNext': tourStep(1); return;
      case 'tourEnd': endTour(); return;
      case 'card': showCard(el.dataset.k, el.dataset.id); return;
      case 'belmap': belMap(); return;
      case 'ldrs': leadersMap(); return;
      case 'bel': beliefSheet(el.dataset.cid); return;
      case 'czinfo': if (U.modal) closeModal(); czarSheet(el.dataset.cz); return;
      case 'seats': if (U.modal) closeModal(); seatsSheet(); return;
      case 'note': { const n = U.notes[+el.dataset.i]; if (n) modal({ dismiss: 1, html: `<h2>Round ${n.r}</h2><p>${n.h}</p>`, ok: 'Close' }); return; }
      case 'moodinfo': modal({ dismiss: 1, html: moodFull(), ok: 'Close' }); return;
      case 'stashinfo': stashSheet(); return;
      case 'council': council(); return;
      case 'roundinfo': roundSheet(); return;
      case 'airinfo': airSheet(); return;
      case 'potinfo': potSheet(); return;
    }
    if (!st || !st.step || st.step.who !== me()) return;
    switch (a) {
      case 'pickb': { const b = el.dataset.b; if (st.step.k === 'build') { const why = CG.canBuild(st, me(), b, true); if (why) { showInfoOnly(b); return; } if (!U.replacing && !CG.placements(st, me(), b).length) { noRoom(b); return; } } if (U.replacing && st.step.k === 'build') { if (replaceOpts(U.replacing).indexOf(b) < 0) { caption(`A ${esc(B[b].short)} can't go in that spot.`, 'bad'); return; } U.bsel = b; } else U.bsel = U.bsel === b && st.step.k === 'build' ? null : b; U.rot = 0; U.tap = null; Snd.play('tap'); render(); if (U.bsel) panelTop(); return; }
      case 'unpick': U.bsel = null; U.replacing = null; render(); return;
      case 'bmenu': bMenu(el.dataset.iid); return;
      case 'rot': U.rot = 1 - U.rot; drawGhost(); return;
      case 'law': act({ type: 'law', id: el.dataset.id }); return;
      case 'wpick': { const id = el.dataset.cid, i = U.wsel.indexOf(id), n = st.step.n; if (i >= 0) U.wsel.splice(i, 1); else { if (U.wsel.length >= n) U.wsel.shift(); U.wsel.push(id); } Snd.play('tap'); if (U.modal && U.modal.wake) { const box = $('wopen'); if (box) box.innerHTML = openBody(st.step); renderLeft(); } else render(); return; }
      case 'wakego': if (U.wsel && U.wsel.length === st.step.n && act({ type: 'wake', ids: U.wsel.slice(), as: Object.assign({}, U.wjob) })) { U.wsel = null; U.wjob = {}; } return;
      case 'wjob': if (el.dataset.spec === 'civilian') delete U.wjob[el.dataset.cid]; else U.wjob[el.dataset.cid] = el.dataset.spec; Snd.play('tap'); render(); return;
      case 'runsel': U.runs.on[el.dataset.k] = el.dataset.cid; Snd.play('tap'); render(); return;
      case 'rungo': act({ type: 'nominate', run: Object.assign({}, U.runs.on) }); return;
      case 'side': act({ type: 'side', side: el.dataset.v }); return;
      case 'give': act({ type: 'give', to: el.dataset.v }); return;
      case 'claim': act({ type: 'claim', i: +el.dataset.v }); return;
      case 'feed': act({ type: 'feed' }); return;
      case 'scrub': act({ type: 'scrub' }); return;
      case 'order': act({ type: 'order', choice: el.dataset.c }); return;
      case 'rec': act({ type: 'recommend', mid: el.dataset.mid }); return;
      case 'draft': act({ type: 'draft', card: el.dataset.card, loc: el.dataset.loc }); return;
      case 'supgo': act({ type: 'supply', give: Object.assign({}, U.supG) }); return;
      case 'sup': { const m = el.dataset.v, d = +el.dataset.d; U.supG[m] = Math.max(0, (U.supG[m] || 0) + d); Snd.play('tap'); render(); return; }
      case 'ann': { const m = el.dataset.mid, i = U.annSel.indexOf(m), S = st.step; if (i >= 0) U.annSel.splice(i, 1); else if (U.annSel.length >= S.max) { caption(`Up to ${S.max} trips. Tap one to take it off.`); return; } else U.annSel.push(m); Snd.play('tap'); render(); return; }
      case 'annauto': U.annSel = CG.botAction(st, me()).mids.slice(); Snd.play('tap'); render(); return;
      case 'anngo': act({ type: 'announce', mids: U.annSel.slice() }); return;
      case 'trip': { const w = e.target.closest('.w'), m = el.dataset.mid; if (w && !U.selC && !(st.step.forced || {})[w.dataset.cid]) { U.plan[w.dataset.cid] = 'rest'; Snd.play('tap'); render(); return; } if (U.selC) return assignToTrip(m); U.tripAt = U.tripAt === m ? null : m; Snd.play('tap'); render(); return; }
      case 'mkto': U.mk.to = el.dataset.s; U.mk.want = {}; Snd.play('tap'); render(); return;
      case 'mkg': case 'mkw': { const b = U.mk[a === 'mkg' ? 'give' : 'want'], k = el.dataset.v; b[k] = Math.max(0, (b[k] || 0) + (+el.dataset.d)); Snd.play('tap'); render(); return; }
      case 'mkfill': { const b = CG.bestSwap(st, me()); if (b) { U.mk = { r: st.round, to: b.to, give: Object.assign({}, b.give), want: Object.assign({}, b.want) }; Snd.play('pick'); render(); } return; }
      case 'offer': if (act({ type: 'offer', to: U.mk.to, give: bagN(U.mk.give), want: bagN(U.mk.want) })) { U.mk.give = {}; U.mk.want = {}; render(); } return;
      case 'deal': { const k = el.dataset.v, d = CG.dealDef(st.step.deals[k]); modal({ dismiss: 1, html: `<h2>${k === 'halcyon' ? '◉ A deal with HALCYON' : '⚑ A deal with the rebels'}?</h2><p>${esc(d.text)}. Nobody else sees it, but 1 time in ${X.market.found} it comes out: everybody likes you 1 less, and voters call you greedy.</p>`, btns: [{ id: 'no', t: 'Not now' }, { id: 'yes', t: 'Shake on it', go: 1 }], on: { yes: () => act({ type: 'deal', with: k }) } }); return; }
      case 'mkdone': act({ type: 'done' }); return;
      case 'ans': act({ type: 'answer', ok: el.dataset.v === '1' }); return;
      case 'train': assignToLesson(el.dataset.spec); return;
      case 'tech': { const w = CG.techWhy(st, me(), el.dataset.id); if (w) { caption(`${esc(X.techs[el.dataset.id].name)}: ${esc(w)}.`, 'bad'); return; } act({ type: 'tech', id: el.dataset.id }); return; }
      case 'ends': caption('This card has two ends: tap the one you want.'); el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); return; // the middle of a mixed card
      case 'dall': U.dAll = !U.dAll; render(); return;
      case 'towerinfo': modal({ dismiss: 1, html: towerFull(), ok: 'Close' }); return;
      case 'selc': { const c = st.col[el.dataset.cid]; if (!assigningNow()) return beliefSheet(c.id); if (!CG.canWork(st, c)) { caption(`${c.name}: ${jobLabel(c)}.`); return; } if ((st.step.forced || {})[c.id]) { caption(`HALCYON has taken ${esc(c.name.split(' ')[0])} for its own trip.`); return; } if (tripAt() && U.selC !== c.id) { U.selC = c.id; assignToTrip(tripAt()); return; } U.selC = U.selC === c.id ? null : c.id; Snd.play('tap'); render(); if (U.selC) caption(`${esc(c.name)}: tap a trip, a building or a job to learn.`); return; }
      case 'autoplan': { const pl = CG.botAction(st, me()); if (pl && pl.plan) { U.plan = Object.assign({}, pl.plan); U.selC = null; Snd.play('pick'); render(); caption(phone() ? 'A suggested plan. Change what you like.' : 'A suggested plan: change anything you like, then tap Done.'); } return; }
      case 'clearplan': U.plan = {}; for (const k of Object.keys(st.step.forced || {})) U.plan[k] = st.step.forced[k]; render(); return;
      case 'sendplan': { const idle = CG.blds(st, me()).filter(b => !CG.isDark(st, b) && !Object.values(U.plan).some(x => x === 'b:' + b.iid)); const free = CG.awake(st, me()).filter(c => CG.canWork(st, c) && (!U.plan[c.id] || U.plan[c.id] === 'rest')); if (idle.length && free.length && !U.warned && !U.net) { U.warned = 1; caption(`${idle.length} building${idle.length > 1 ? 's are' : ' is'} idle and ${free.length} people are free. Idle buildings make nothing. Tap Done again to go on anyway.`); return; } U.warned = 0; act({ type: 'commit', plan: Object.assign({}, U.plan) }); return; }
      case 'hurt': act({ type: 'hurt', cid: el.dataset.cid }); return;
      case 'sab': act({ type: 'sabotage', iid: el.dataset.iid }); return;
      case 'find': act({ type: 'find', choice: el.dataset.c }); return;
      case 'meet': act({ type: 'meet', choice: el.dataset.c }); return;
      case 'grant': act({ type: 'grant', to: el.dataset.s }); return;
      case 'perk': act({ type: 'perk', id: el.dataset.id }); return;
      case 'withdraw': act({ type: 'withdraw' }); return;
      case 'trade': act({ type: 'trade', res: el.dataset.r }); return;
      case 'donebuild': { const n = toOpen(); if (n) { caption(`Open your new land first: tap ${n === 1 ? 'a striped plot' : `${n} striped plots`} on your grid.`, 'bad', 4); Snd.play('bad'); const g = $('grid'); g.classList.remove('askland'); void g.offsetWidth; g.classList.add('askland'); return; } } if (act({ type: 'done' })) { U.bsel = null; U.replacing = null; } return;
      case 'approve': act({ type: 'approve', ok: el.dataset.ok === '1' }); return;
      case 'punish': act({ type: 'punish', pick: el.dataset.p }); return;
      case 'hit': case 'reply': act({ type: st.step.k, to: el.dataset.to }); return;
    }
  });
  // the build checklist: every condition for a building, met or not
  function whyNot(bid) {
    const st = U.st, s0 = me(), p = P(s0), d = B[bid], miss = d.needs.filter(n => !CG.has(st, s0, n));
    const have = CG.blds(st, s0).filter(b => b.id === bid).length;
    return [
      [have < X.maxCopies[d.tier], `Fewer than ${X.maxCopies[d.tier]} on your grid (you have ${have})`],
      [!miss.length || !!p.bpFor[bid] || (miss.length === 1 && p.bps > 0), d.needs.length ? `Prerequisites standing: ${d.needs.map(n => B[n].short + (CG.has(st, s0, n) ? ' ✓' : ' ✗')).join(', ')}${miss.length === 1 && p.bps ? ' (a blueprint covers one)' : ''}` : 'No prerequisites'],
      [p.stash.metal >= CG.costOf(st, s0, bid), `${CG.costOf(st, s0, bid)} metal (you have ${p.stash.metal})`],
      [d.tier < 3 || p.stash.rare + p.stash.art > 0, d.tier === 3 ? `A rare metal or an artifact (you have ${p.stash.rare + p.stash.art})` : 'No rare metal needed'],
      [CG.placements(st, s0, bid).length > 0, `Room for ${d.size.join('×')} on your open land`]
    ];
  }
  function showInfoOnly(bid) { modal({ dismiss: 1, html: `${chartHtml(bid, null, null)}<p class="small"><b>Checklist</b></p>${whyNot(bid).map(([ok, t]) => `<div class="chk ${ok ? 'yes' : 'no'}">${ok ? '✓' : '✗'} ${esc(t)}</div>`).join('')}${B[bid].needs.length ? `<p class="small muted">Needs on your grid: ${B[bid].needs.map(n => esc(B[n].name) + (CG.has(U.st, me(), n) ? ' ✓' : '')).join(', ')}.</p>` : ''}`, ok: 'Close' }); }
  for (const b of $('tabs').children) b.onclick = () => { U.tab = b.dataset.t; Snd.play('tap'); render(); };
  // hovering a choice shows, in the seat forecast, what it would do to next round's seats
  document.addEventListener('mouseover', e => {
    if (!U.st || phone()) return;
    const el = e.target.closest('#pbody [data-ck]'), ck = el ? el.dataset.ck : null;
    if (ck === U.fcKey) return; U.fcKey = ck;
    const ch = ck ? chipsNow()[ck] : null, tr = {}; let any = 0;
    if (ch) for (const c of ch) if (c.t === 'tr' && c.n) { (tr[c.s] = tr[c.s] || {})[c.k] = (tr[c.s][c.k] || 0) + c.n; any = 1; }
    U.fcHover = any ? { tr } : null;
    $('czarBox').innerHTML = fcHtml() + roundNotes();
  });

  // ---------- playing back what happened ----------
  function floatAt(iid, text, color, delay, dy, small) {
    const st = U.st, b = st.B[iid]; if (!b || b.owner !== me()) return;
    setTimeout(() => {
      const c = cellPx(), el = document.createElement('div'); el.className = 'float' + (small ? ' sm' : '');
      if (Array.isArray(text)) { el.classList.add('stack'); el.style.maxWidth = Math.max(56, b.w * c - 4) + 'px'; if (b.w * c < 120) el.classList.add('narrow'); for (const [t, col, sm] of text) { const d = document.createElement('div'); d.textContent = t; d.style.color = col; if (sm) d.className = 'sm'; el.appendChild(d); } } else { el.textContent = text; el.style.color = color || '#fff'; }
      el.style.left = (b.x * c + b.w * c / 2) + 'px'; el.style.top = (b.y * c + b.h * c / 2 - 12 + (dy || 0)) + 'px';
      $('gfx').appendChild(el); setTimeout(() => el.remove(), Array.isArray(text) ? 2300 : 1700);
    }, (delay || 0) * 1000 / U.speed);
  }
  function flashRival(s) { const el = document.querySelector(`.rv[data-s="${s}"]`); if (el) { el.animate([{ boxShadow: '0 0 0 3px #f6dc96' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 700 }); } }
  function shake() { const a = $('app'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }
  function tickPot() { // numbers tick toward the pot's real values
    if (!U.st || !U.potGoal) return;
    for (const k of RES4) {
      const goal = U.potGoal[k], cur = U.disp[k] == null ? goal : U.disp[k];
      if (cur === goal) { U.disp[k] = goal; continue; }
      const nx = cur + Math.sign(goal - cur) * Math.max(1, Math.round(Math.abs(goal - cur) / 6));
      U.disp[k] = nx; const el = document.querySelector(`[data-pot="${k}"]`); if (el) { el.innerHTML = `${resI(k)} ${nx}`; }
      if (goal > cur) Snd.play('coin', (nx % 6));
    }
  }
  function play(evs, mineAct) {
    const st = U.st, s0 = you(); // (nobody is "you" to somebody who watches: all of it is told as somebody else's)
    // what your own choice did comes first (up to its 'acted' marker): you saw it on the chips, so it goes to Latest
    // without a caption; what followed is captioned as usual
    if (evs.some(e => e.t === 'election')) U.hush = 1; // the screen behind the sheets waits for the count
    let direct = !!mineAct && evs.some(e => e.t === 'acted');
    let pays = [], tracks = {}, mineT = [], mineS = [], mineR = [], tileT = {};
    // the round these events belong to (a 'round' event moves it on)
    let recap = 0, curR = st.round; { const re = evs.find(e => e.t === 'round'); if (re) curR = re.r - 1; }
    // your stash shows its old numbers until each change's reason plays, then moves with it
    { const sev = evs.filter(e => e.t === 'stash' && e.s === s0); if (sev.length && !U.sshow) { U.sshow = {}; for (const k of STASHK) U.sshow[k] = stashNow(k) - sev.filter(e => e.k === k).reduce((a, e) => a + e.n, 0); } }
    const flushPays = () => {
      if (!pays.length) return;
      const list = pays, tt = tileT; pays = []; tileT = {};
      beat(0, () => { if (U.map) setMap(false); });
      beat(1.5, () => {
        let i = 0;
        for (const e of list) {
          if (e.s !== s0) { flashRival(e.s); continue; }
          if (e.dark) { floatAt(e.iid, 'dark', '#ff8a6a', i * 0.12); continue; }
          if (e.idle) { floatAt(e.iid, 'idle', '#ffb39a', i * 0.12); continue; }
          // one card per building: what it made, standing the crew earned here, and what the neighbours did
          // the tile already shows what it makes, so its float shows a tick and the standing earned there (what it
          // made goes into the pot's numbers, which move with it)
          const lines = [['✓', '#f6efd0']];
          const tk = tt[e.iid]; if (tk) lines[0][0] += ' ' + Object.keys(tk).map(k => `${X.tracks[k].icon}${sgn(tk[k])}`).join('');
          const adj = []; if (e.pay && e.pay.adj) adj.push(`+${e.pay.adj}${X.res.food.icon} from neighbours`); if (e.relayUp) adj.push(`upkeep −${e.relayUp}: Relay beside`);
          if (adj.length) lines.push([adj.join(' · '), '#a6e0a0', 1]);
          floatAt(e.iid, lines, null, i * 0.14, -8 * (lines.length - 1));
          i++; setTimeout(() => Snd.play('coin', i), i * 140 / U.speed);
        }
      });
      flushNotes();
    };
    // one beat for every change to your standing and stash since the last one, each line with its reason
    const flushNotes = quiet => {
      const T = mineT, S = mineS, R = mineR, others = tracks, r = curR; mineT = []; mineS = []; mineR = []; tracks = {};
      for (const s of Object.keys(others)) { const o = others[s], tot = TR.reduce((a, k) => a + (o[k] || 0), 0); if (TR.some(k => o[k])) note(r, `<span style="color:${seatCol(s)}">${esc(P(s).name)}</span> ${sgn(tot)} standing (${TR.filter(k => o[k]).map(k => `${X.tracks[k].name} ${sgn(o[k])}`).join(', ')})`, 1); }
      if (!T.length && !S.length && !R.length) return;
      const merge = (list, key) => { const m = []; for (const e of list) { const f = m.find(x => key(x) === key(e)); if (f) f.n += e.n; else m.push(Object.assign({}, e)); } return m.filter(x => x.n); };
      // workers' standing is one line per track ("❦+2 at work: Kit, Saoirse"); the detail keeps each name
      const wk = /^(.+) works the (.+)$/, T2 = []; const byK = {};
      for (const e of T) { const m = wk.exec(e.why); if (m && e.n > 0) { const g = byK[e.k] = byK[e.k] || { k: e.k, n: 0, who: [] }; g.n += e.n; if (g.who.indexOf(m[1].split(' ')[0]) < 0) g.who.push(m[1].split(' ')[0]); } else T2.push(e); }
      for (const k of Object.keys(byK)) T2.unshift({ k, n: byK[k].n, why: 'at work: ' + byK[k].who.join(', ') });
      const mT = merge(T, e => e.k + '|' + e.why), gT = merge(T2, e => e.k + '|' + e.why), mS = merge(S, e => e.k + '|' + e.why), mR = merge(R, e => e.o + '|' + e.dir + '|' + e.why);
      const relL = e => `<b>${e.n > 0 ? '♥' : '☠'} ${esc(e.dir ? P(e.o).name + ' → you' : 'you → ' + P(e.o).name)} ${sgn(e.n)}</b>: ${esc(e.why)}`, relS = e => `<b>${e.n > 0 ? '♥' : '☠'}${esc(shortNm(e.o))}${sgn(e.n)}</b> ${esc(clip(e.why, 8))}`;
      // your stash first (your crew's share), then your standing, then regard: Andy's "MY people first"
      const lines = mS.map(e => stLine(e.k, e.n, e.why)).concat(mT.map(e => trLine(e.k, e.n, e.why)), mR.map(relL));
      // Latest: one short line per change, with the track's name and its reason (tap for the detail);
      // the caption: the same, grouped (all the workers on a track in one line) and with icons
      const shorts = mS.map(e => stN(e.k, e.n, e.why)).concat(mT.map(e => trN(e.k, e.n, e.why)), mR.map(relS));
      const caps = mS.map(e => stS(e.k, e.n, e.why)).concat(gT.map(e => trS(e.k, e.n, e.why)), mR.map(relS));
      if (!lines.length) return;
      beat(quiet ? 0.1 : 0.9, () => {
        const sum = {}; for (const e of T) sum[e.k] = (sum[e.k] || 0) + e.n; U.trk = sum; U.trkSum = T.reduce((a, e) => a + e.n, 0);
        const sd = {}; for (const e of S) { sd[e.k] = (sd[e.k] || 0) + e.n; if (U.sshow) U.sshow[e.k] = (U.sshow[e.k] || 0) + e.n; } U.sdelta = sd;
        lines.forEach((l, i) => note(r, l, 0, shorts[i]));
        const mx = phone() ? 2 : 3, shown = caps.length > mx ? caps.slice(0, mx - 1).concat([`<span class="muted">+${caps.length - mx + 1} in ${phone() ? 'You' : 'Latest'}</span>`]) : caps;
        if (!quiet) caption(shown.map(l => `<div class="nl">${l}</div>`).join(''), 'note', 2.4 + 0.7 * shown.length);
        renderTop(); renderLeft(); if (phone()) renderGrid(); goalLine();
        let i = 0; for (const k of Object.keys(sum)) if (sum[k]) setTimeout(() => Snd.play('track', i++), i * 90);
        if (sd.metal > 0) Snd.play('coin', 2);
        setTimeout(() => { U.trk = {}; U.trkSum = 0; U.sdelta = null; if (U.st) { renderTop(); if (phone()) renderGrid(); } }, 2600 / Math.sqrt(U.speed));
      });
    };
    const flushTracks = flushNotes;
    // new colonists: who, how many, and why that many (the AI's wake-up rule)
    const wakeNote = (cids, why) => beat(1.2, () => {
      const cs = cids.map(id => U.st.col[id]).filter(Boolean);
const who = cs.map(c => `<span title="${esc(X.specs[c.spec].name)}, loyal to ${X.tracks[c.loyal].name}">${X.specs[c.spec].icon}${esc(c.name.split(' ')[0])} ${X.tracks[c.loyal].icon}</span>`).join(', ');
      const h = cs.length ? `<b>❄ ${cs.length} colonist${cs.length > 1 ? 's' : ''} woke</b>: ${who}. <span class="why">${esc(why)}.</span>` : `<b>❄ No colonists woke for you</b>: <span class="why">${esc(why)}.</span>`;
      caption(h, cs.length ? 'good' : '', 4.5); note(curR, h, 0, cs.length ? `❄ +${cs.length}: ${esc(cs.map(c => c.name.split(' ')[0]).join(', '))}` : `❄ none woke`); renderCrew(); renderLeft(); if (cs.length) { Snd.play('good'); moment(`<h2>${cs.length === 1 ? esc(cs[0].name.split(' ')[0]) + ' is awake' : cs.length + ' people are awake'}</h2>${wokeHtml(cs)}`); }
    });
    // a Czar seat changing hands: who, which seat, why, and what the seat does
    const czarNote = e => {
      const d = X.czars[e.cz], mine = !watching() && (e.s === s0 || e.from === s0); // (somebody who watches gets the line, not the sheet that says "you")
      const h = e.s ? `<b>${d.icon} ${esc(nm(e.s))} ${e.s === s0 ? 'are' : 'is'} now ${esc(d.name)}</b>${e.from && e.from !== e.s ? ` (was ${esc(nm(e.from))})` : ''}: ${esc(e.why)}.${mine && e.s === s0 ? ` <span class="why">The ${esc(d.name)}: ${esc(d.does)}</span>` : ''}`
        : `<b>${d.icon} ${esc(nm(e.from))} ${e.from === s0 ? 'lose' : 'loses'} the ${esc(d.name)} seat</b>: ${esc(e.why)}.`;
      const sh = e.s ? `${d.icon} ${esc(shortNm(e.s))} now ${esc(d.name)}` : `${d.icon} ${esc(shortNm(e.from))} ${e.from === s0 ? 'lose' : 'loses'} ${esc(d.name)}`;
      if (e.cz === 'president' && e.how === 'elected') { note(curR, h, !mine, sh); return; } // the election sheet says it
      // a seat you just lost, filled by someone else: say who and why, with the loss
      if (!mine && evs.some(x => x.t === 'czar' && x.cz === e.cz && x.from === s0)) { beat(0.6, () => { note(curR, h, 0, sh); caption(h); }); return; }
      if (!mine) { note(curR, h, 1, sh); return; }
      if (e.s && e.s !== s0 && evs.some(x => x.t === 'czar' && x.cz === e.cz && x.from === s0 && !x.s)) { beat(0.6, () => { note(curR, h, 0, sh); caption(h); }); return; } // the loss has had its own sheet
      // a seat you gain or lose matters: it waits for a tap
      beat(0, () => { note(curR, h, 0, sh); renderLeft(); Snd.play(e.s === s0 ? 'good' : 'bad'); moment(`<h2>${d.icon} ${e.s === s0 ? (e.cz === 'president' ? `${esc(Tl.jim(st))} is yours` : 'You are ' + esc(d.name)) : 'You lose ' + esc(d.name)}</h2><div class="wrow big"><span>${e.s === s0 ? esc(Tl.job[e.cz]) : 'Somebody else does that job now.'}</span>${whyB(['boss'])}</div>${e.tbl && e.s === s0 ? `<h3>Why you: ${esc(e.why)}</h3>${seatTable(e.cz, e.tbl, e.by)}` : `<p class="small muted">Why: ${esc(e.why)}.</p>`}`); });
    };
    for (const e of evs) {
      switch (e.t) {
        case 'round': U.dice = []; flushPays(); flushTracks(); curR = e.r; beat(0.2, () => { U.out = {}; syncCrowd(); }); beat(1.1, () => { caption(`<b>Round ${e.r}</b>`); aiSay('round'); }); recap = 1; break;
        // HALCYON's pick joins the same line as the others who woke ("3 colonists woke"), with its reason
        case 'wake': if (e.s === s0 && e.why && !(/^HALCYON's pick/.test(e.why) && evs.some(x => x.t === 'wakes' && x.s === s0))) wakeNote([e.cid], e.why); break;
        case 'wakes': if (e.s === s0) { const ai = evs.filter(x => x.t === 'wake' && x.s === s0 && /^HALCYON's pick/.test(x.why || '')); wakeNote(e.cids.concat(ai.map(x => x.cid)), e.why + (ai.length ? '; +1 ' + ai[0].why : '')); } break;
        case 'czar': czarNote(e); break;
        case 'stash': if (e.s === s0) mineS.push(e); break;
        // your people's beliefs moving: a line each; a change of sides is said out loud
        case 'belief': if (e.s === s0 && e.el) { const c = U.st.col[e.cid]; if (c) note(curR, `${esc(c.name.split(' ')[0])}: ${esc(e.why)} (+${e.n} ${X.tracks[e.k].name})`, 1); } else if (e.s === s0 || e.by === s0) { const c = U.st.col[e.cid] || {}, w = esc((c.name || '').split(' ')[0]), fl = e.from !== e.to || !!e.set, f = k => `<b style="color:${X.tracks[k].color}">${X.tracks[k].icon} ${X.tracks[k].name}</b>`;
          const h = e.set ? `🔒 ${w}'s mind is made up: ${f(e.set)}, for good (${esc(e.why)})` : fl ? `⇄ ${w} changes sides: ${f(e.from)} → ${f(e.to)} (${esc(e.why)})` : `↗ ${w} leans more to ${f(e.k)}: ${esc(e.why)}`;
          beat(fl ? 2.2 : 0, () => { note(curR, h, 0, `${e.set ? '🔒' : fl ? '⇄' : '↗'} ${w} → ${f(e.k)}`); if (fl) { caption(`<div class="belcap" data-a="bel" data-cid="${e.cid}">${belSvg(c, 2, e.was)}<div>${h}</div></div>`, 'note', 3.6); Snd.play('track'); renderCrew(); renderTop(); } }); } break;
        case 'friends': { const a = U.st.col[e.a], b = U.st.col[e.b]; if (a && b && (a.owner === s0 || b.owner === s0)) beat(0, () => { const h = `♥ ${esc(a.name.split(' ')[0])} and ${esc(b.name.split(' ')[0])} are friends now`; note(curR, h, 0, h); }); } break;

        case 'reveal': beat(1.8, () => { caption(e.plays.map(t => `<span style="display:inline-block;text-align:center;color:${seatCol(t.s)}"><span class="mini" style="--k:${X.jobs[t.job].color}" title="${esc((CG.cardDef(t.id) || {}).name || '')}">${CG_ART(t.loc)}<i>${X.jobs[t.job].icon}</i></span><br>${esc(t.s === s0 ? 'You' : shortNm(t.s))}</span>`).join('')); renderTop(); }); break;
        case 'votes': break; // the cards say it; the list is on the next step
        // the Supply Czar's choice is always shown, also when it is nothing
        case 'pledged': { const l = Object.keys(e.give).filter(m => e.give[m]), W = e.s ? `${esc(nm(e.s))} (Supply Czar)` : 'Nobody is Supply Czar: the pot', S = l.map(m => `${placeN(m)} ${e.give[m]}`).join(', '), h = l.length ? `▤ ${W} send${e.s === s0 ? '' : 's'} supplies: ${l.map(m => `${placeN(m)} ${e.give[m]}`).join(', ')}` : `▤ ${W} send${e.s === s0 ? '' : 's'} <b>no supplies at all</b>${e.max ? ', though there were some' : ': the pot is empty'}`; note(curR, l.length ? `▤ ${e.s ? esc(nmL(e.s)) : 'The pot'}: ${S}` : h, 0); beat(l.length ? 1.6 : 2.4, () => { caption(h, l.length ? '' : 'bad'); renderTop(); }); break; }
        case 'announced': { const h = `➤ The trips: ${e.trips.map(placeN).join(', ') || 'none this round'}`, lost = e.s !== s0 && e.out.some(m => voteOf(m).by.indexOf(s0) >= 0) && !e.trips.some(m => voteOf(m).by.indexOf(s0) >= 0); note(curR, h, 0); beat(1.4, () => caption(h + (lost ? '. None of your votes' : ''), lost ? 'bad' : 'good'));
          for (const m of e.dry || []) { const w = `${placeN(m)} goes with no packs. If it fails, that is on ${e.s === s0 ? 'you' : esc(nm(e.s))}, the Mission Czar`; note(curR, w, 0, `▤ ${placeN(m)} goes with no packs`); beat(1.8, () => caption(w, 'bad')); } break; }
        // everybody shows who they sent
        case 'muster': if (e.list.length) beat(0, () => moment(`<h2>Who went where</h2>${musterHtml(e.list)}<p class="small">${nu('The number is how strong each group is. ')}The strongest group ${wo('is first in each row, and ')}picks a prize first, if the trip works.</p>${whyB(['strong'])}`)); break;
        case 'taken': if (e.s === s0) beat(0, () => moment(`<h2>◉ HALCYON takes ${e.cids.length === 1 ? 'one' : e.cids.length} of your people</h2><p>${e.cids.map(c => esc((U.st.col[c] || {}).name || '')).join(', ')} go${e.cids.length === 1 ? 'es' : ''} on its trip to ${esc(X.locs[CG.mdef(e.mid).loc].name)}. The tech <b>${esc(X.techs.lockout.name)}</b> would stop this.</p>${whyB(['tree'])}`)); break;
        case 'research': if (e.s === s0) beat(1.1, () => { const R = X.research[e.k], h = `⚛ +${e.n} ${esc(R.full)}: ${esc(e.why)}`; caption(h, 'good'); note(curR, h); renderLeft(); }); break;
        case 'trained': if (e.s === s0) { const c = U.st.col[e.cid] || {}, w = esc((c.name || '').split(' ')[0]), J = X.specs[e.spec]; const h = e.was === e.spec ? `▲ ${w} is a better ${esc(J.name)}: level ${e.to}` : `✎ ${w} is ${aN(J.name)} ${J.icon} ${esc(J.name)} now`; beat(0.7, () => { caption(h, 'good'); note(curR, h); renderCrew(); }); } break;
        case 'tech': { const T = X.techs[e.id], h = `⚛ ${esc(nm(e.s))} learn${e.s === s0 ? '' : 's'} <b>${esc(T.name)}</b>: ${esc(T.text)}`; note(curR, h, e.s === s0 ? 0 : 1); beat(1.2, () => { caption(h, e.s === s0 ? 'good' : ''); renderLeft(); }); break; }
        case 'techpay': if (e.s === s0) note(curR, `⚛ ${esc(X.techs[e.id].name)}: +${e.n} food for the pot`); break;
        // everything stops for the two cubes: the Volcano, big, until you tap
        case 'draw': flushPays(); flushNotes(); beat(0, () => { renderTop(); Snd.play('threat'); shake(); const E = X.events[e.cubes.join('+')] || X.events[e.cubes.slice().reverse().join('+')], C = CG.evCols(U.st), ak = C.cols.ai;
          modal({ cls: 'evmodal volcbig', html: `<h2>Two cubes come out</h2>${volcSvg(U.st.bag || [], e.cubes)}<h2 class="ename">${esc(e.name)}</h2>${E ? `<div class="wrow big"><i class="ti">♨</i><span>First the dirty air bites ${Tl.HARD[C.cols.planet]}: ${esc(evFill(E.planet.text, C.cols.planet))}</span></div><div class="wrow big"><i class="ti">◉</i><span>${ak === 'gift' ? 'Then HALCYON gives a reward' : `Then HALCYON answers: ${esc(evFill(E.ai.text, ak))}`}</span></div>` : ''}<p class="small muted">${e.chooser ? `${esc(Tl.jim(st))} is ${e.chooser === s0 ? 'yours' : `from ${esc(nm(e.chooser))}'s colony`}. ${e.far ? `It hits the 2 leaders farthest from ${esc(nmL(e.chooser))}.` : `${e.chooser === s0 ? 'You pick' : 'They pick'} who the dirty air hits${ak === 'gift' ? ', and who gets the reward' : ''}.`}` : 'There is no President to pick who it hits.'}</p>`, ok: e.chooser === s0 && !e.far ? 'Pick who' : 'Go on' }); }); break;
        case 'tripreport': if (e.rows.length) beat(0, () => reportModal(e)); break;
        case 'seam': beat(0, () => moment(`<h2>▣ The old seams run thin</h2><p>From now on every mine and every metal trip brings 1 metal less. Early metal was the easy metal.</p>${whyB(['seam'])}`)); break;
        case 'greed': { const h = `👀 ${esc(nm(e.s))} help${e.s === s0 ? ' yourself' : 's themselves'}: ${esc(e.why)}. Voters saw it`; note(curR, h, e.s === s0 ? 0 : 1, `👀 Greedy: ${esc(nmL(e.s))}`); if (e.s === s0) beat(1.6, () => caption(`${h}: whoever you put up counts as ${X.greed.step} steps further from every voter`, 'bad')); break; }
        case 'swap': { const h = `⚖ ${esc(nm(e.from))} give${e.from === s0 ? '' : 's'} ${esc(nmL(e.to))} ${esc(Tl.bag(e.give))} for ${esc(Tl.bag(e.want))}`, m = e.from === s0 || e.to === s0; note(curR, h, m ? 0 : 1); beat(m ? 1.4 : 0.7, () => { caption(h, m ? 'good' : ''); if (m) Snd.play('coin'); }); break; }
        case 'offered': if (e.from === s0 && !e.ok) beat(1.4, () => { caption(`${esc(P(e.to).name)} says no: ${esc(e.why)}`, 'bad'); Snd.play('bad'); }); else if (e.to === s0) break; else if (!e.ok) note(curR, `⚖ ${esc(nmL(e.to))} says no to ${esc(nmL(e.from))}`, 1); break;
        case 'dealt': if (e.s === s0) beat(1.4, () => { const h = `☾ ${esc(CG.dealDef(e.id).name)}: ${esc(CG.dealDef(e.id).text)}`; caption(h, 'good'); note(curR, h); }); break;
        case 'caught': { const h = `☾ People find out: ${esc(nm(e.s))} made a private deal with ${e.w === 'halcyon' ? 'HALCYON' : 'the rebels'}`; note(curR, h, 0, `☾ Found out: ${esc(nmL(e.s))} and ${e.w === 'halcyon' ? 'HALCYON' : 'the rebels'}`); beat(0, () => moment(`<h2>☾ It came out</h2><p>${esc(nm(e.s))} made a private deal with ${e.w === 'halcyon' ? 'HALCYON' : 'the rebels'}. Everybody likes ${e.s === s0 ? 'you' : 'them'} 1 less, and voters call ${e.s === s0 ? 'you' : 'them'} greedy.</p>${whyB(['deal'])}`)); break; }
        case 'tevent': flushNotes(); U.tev = e; note(curR, `♨ ${esc(E2(e).planet.name)}: ${e.to.map(x => esc(nm(x))).join(' and ') || 'nobody'}`, e.to.indexOf(s0) >= 0 ? 0 : 1); break;
        // the card comes up once the President has handed out both
        case 'answer2': { const T = U.tev; U.tev = null; if (T) beat(0, () => { modal({ html: teventHtml(T, e), ok: 'OK', cls: 'evmodal' }); if (T.to.indexOf(s0) >= 0 || (!e.gift && e.to && e.to.indexOf(s0) >= 0)) shake(); }); note(curR, e.none ? '◉ HALCYON is locked out' : e.gift ? `◉ HALCYON's reward: ${e.n} metal to ${esc(nmL(e.to[0]))}` : `◉ HALCYON: ${esc(e.name)}, on ${e.to.map(x => esc(nmL(x))).join(' and ')}`, e.to && e.to.indexOf(s0) >= 0 ? 0 : 1); break; }
        case 'election': beat(0, () => electionModal(e)); break;
        case 'law': if (e.s === s0) beat(0.6, () => caption(`⚖ You pass <b>${esc(lawDef(e.id).name)}</b>.`)); else beat(0, () => moment(`<h2>⚖ ${esc(lawDef(e.id).name)}</h2><p>${esc(lawDef(e.id).text)}</p><p class="small muted">${esc(nm(e.s))}'s law, for everybody, until the next vote.</p>${whyB(['law'])}`)); break;
        case 'expose': beat(2.0, () => { caption(`<b>${esc(nm(e.s))}</b> expose${e.s === s0 ? '' : 's'} the AI's order: “${esc(e.text)}”`, 'bad'); aiSay('expose'); Snd.play('fear'); }); break;
        case 'answer': if (e.s === s0 && e.choice === 'obey') beat(0.4, () => aiSay('obey')); if (e.s === s0 && e.choice === 'defy') beat(0.4, () => aiSay('defy')); break;
        case 'mission': if (!e.empty) { flushPays(); flushNotes(); missionBeat(e, evs.find(x => x.t === 'reward' && x.mid === e.mid)); } break;
        case 'reward': break; // what your crew brings home shows as stash lines, each with the mission's name
        case 'lock': beat(1.0, () => { renderTop(); caption(`🔒 The seesaw locks at <b>${esc(moodLabel(e.doubt))}</b> for the draw.`); }); break;
        case 'give': { const L = X.locs[CG.mdef(e.mid).loc] || { name: '' }, h = `★ A tie at ${esc(L.name)} (${e.n} each): ${e.s === e.to ? (e.s === s0 ? 'you pick' : esc(nmL(e.s)) + ' picks') : `${e.s === s0 ? 'you let' : esc(nmL(e.s)) + ' lets'} ${e.to === s0 ? 'you' : esc(nmL(e.to))} pick`} ${e.place === 1 ? 'first' : 'next'}`; if (e.tie.indexOf(s0) >= 0 || e.s === s0) beat(1, () => { caption(h, e.to === s0 ? 'good' : ''); note(curR, h); }); else note(curR, h, 1); break; }
        case 'prize': { const L = X.locs[CG.mdef(e.mid).loc] || { name: '' }, you = e.to === s0, w = prizeWords(e), nmT = you ? 'You' : esc(nmL(e.to));
          const how = e.place && e.of === 1 ? `${you ? 'get' : 'gets'} the prize from ${esc(L.name)}, for the strongest group` : !e.place ? `went alone to ${esc(L.name)}, so ${you ? 'you take' : 'they take'} it` : e.last ? `${you ? 'take' : 'takes'} what is left at ${esc(L.name)}` : `${you ? 'pick' : 'picks'} ${NTH[e.place - 1]} at ${esc(L.name)}`;
          const h = `★ ${nmT} ${how}: ${esc(w.join(' and '))}`, hs = `★ ${nmT}, ${esc(L.name)}: ${esc(w[0])}${w.length > 1 ? ` and ${w.length - 1} more` : ''}`;
          if (you) beat(1.2, () => { caption(h, 'good'); note(curR, h, 0, hs); }); else note(curR, h, 1, hs);
          if (e.none.indexOf(s0) >= 0) { const n = `★ No prize for you at ${esc(L.name)}: the other groups were stronger, and none were left`; beat(1, () => { caption(n); note(curR, n, 0, `★ No prize left for you at ${esc(L.name)}`); }); }
          break; }
        case 'extra': if (e.none) note(curR, `${esc(CG.cardDef(e.card).name)}: nothing (${esc(e.none)}).`, 1); break;
        case 'nominated': break;
        case 'side': if (e.s === s0) beat(0.5, () => caption('🎯 Your goal\'s side is set. Only you see it.')); break;
        case 'peek': if (e.s === s0) beat(0, () => moment(`<h2>📡 Tap the Line</h2><p>${esc(nm(e.of))}'s secret goal is <b>${esc(X.goals[P(e.of).goal].name)}</b>.</p><p class="small muted">Their side stays hidden until they pick it, and after.</p>`)); break;
        case 'rel': if (e.to === s0) mineR.push({ o: e.from, dir: 1, n: e.n, why: e.why }); else if (e.from === s0) mineR.push({ o: e.to, dir: 0, n: e.n, why: e.why }); break;
        case 'picked': if (e.s === s0) beat(0, () => moment(`<h2>Your crew is awake</h2>${wokeHtml(e.ids.map(id => U.st.col[id]).filter(Boolean))}`)); break;
        case 'tobot': { // told at once, even with a sheet open (the round's recap waits for a tap; this must not)
          const t = `<b>${esc(P(e.s).name)}</b> has left the colony: a bot takes the seat.`; caption(t);
          if (U.modal) { const d = document.createElement('p'); d.className = 'small'; d.innerHTML = t; $('mbox').prepend(d); }
          note(curR, `${esc(P(e.s).name)} left the colony; a bot plays their seat.`); break; }
        case 'acted': if (direct) { flushNotes(true); direct = false; } break;
        case 'hurt': if (e.s === s0) beat(0.7, () => { const c = U.st.col[e.cid]; caption(`${esc(c.name)} is wounded.`, 'bad'); Snd.play('bad'); }); break; // a rival's wounded show on their card and in the log
        case 'dead': beat(1.4, () => { const c = U.st.col[e.cid]; caption(`<b>${esc(c.name)}</b> of ${esc(nm(e.s))} is ${e.harvest ? 'taken below and never comes back' : 'killed'}.`, 'bad'); if (e.s === s0) { Snd.play('bad'); shake(); } }); break;
        case 'pay': pays.push(e); break;
        case 'track': if (e.s === s0) { mineT.push(e); if (e.iid) { const t = tileT[e.iid] = tileT[e.iid] || {}; t[e.k] = (t[e.k] || 0) + e.n; } } else (tracks[e.s] = tracks[e.s] || {})[e.k] = ((tracks[e.s] || {})[e.k] || 0) + e.n; break;
        case 'meter': if (e.s === s0) beat(0.5, () => caption(`AI meter ${e.n > 0 ? '+' : ''}${e.n} (${esc(e.why)}): now ${X.zones.find(z => e.to >= z.min && e.to <= z.max).name}.`)); break;
        case 'doubt': if (!e.n) break; beat(0.6, () => { (U.pushes = U.pushes || []).push({ n: e.n, why: e.why }); if (U.pushes.length > 8) U.pushes.shift(); caption(`Seesaw ${pushW(e.n)}: ${esc(shortWhy(e.why))}.`); Snd.mood(clamp(e.to / X.doubt.max, 0, 1)); if (e.to >= 9 && e.n > 0 && Math.random() < 0.5) aiSay('doubt'); if (e.to <= 3 && e.n < 0 && Math.random() < 0.5) aiSay('trust'); renderTop(); }); break;
        case 'built': flushPays(); beat(e.s === s0 ? 0.9 : 0.6, () => {
          U.fresh = { [e.iid]: 1 }; setTimeout(() => { U.fresh = null; }, 700); Snd.play('build');
          if (e.s !== s0) { flashRival(e.s); caption(`${esc(P(e.s).name)} builds a ${esc(B[e.bid].name)}.`); }
          if (e.ai === 'heavy' && U.st.round) aiSay('heavy'); if (e.ai === 'clean' && U.st.round) aiSay('clean');
          render();
        }); flushNotes(); break;
        case 'open': if (e.s === s0) beat(0.2, () => Snd.play('land')); break;
        case 'burn': flushPays(); flushTracks(); beat(1.2, () => { const sh = Object.keys(e.short || {}); if (sh.length) { caption(`The colony runs short: ${sh.map(k => `${X.res[k].icon}${e.short[k]}`).join(' ')}.`, 'bad'); Snd.play('bad'); shake(); } else caption('Everybody has enough to eat and drink this round.', 'good'); }); break;
        case 'punish': if (e.s !== s0) { beat(0.8, () => caption(`${esc(shortNm(e.s))} ${e.covered ? 'blamed; the AI covers' : 'blamed for ' + esc(X.res[e.k].name.toLowerCase())}.`)); break; }
          beat(1.3, () => { caption(e.covered ? `${esc(nm(e.s))} ${e.s === s0 ? 'are' : 'is'} blamed, but the AI covers for ${e.s === s0 ? 'you' : 'them'}.` : `${esc(nm(e.s))} ${e.s === s0 ? 'are' : 'is'} blamed for the ${X.res[e.k].name.toLowerCase()} shortage: ${esc(e.what || 'nothing more')}.`, 'bad'); if (e.s === s0 && !e.covered) { Snd.play('bad'); shake(); } }); break;
        case 'dark': if (e.s === s0 && e.why !== 'blackout') beat(0.6, () => caption(`Your ${esc(B[(U.st.B[e.iid] || { id: 'vault' }).id].short)} goes dark${e.why === 'ai' ? ': the AI switched it off' : e.why === 'sabotage' ? ': sabotage' : e.why === 'tower' ? ': the Volcano' : ''}.`, 'bad')); break;
        case 'shared': beat(1.0, () => { caption(`${esc(nm(e.s))} show${e.s === s0 ? '' : 's'} the colony a find.`); aiSay('share'); }); break;
        case 'buried': if (e.s === s0) beat(0.4, () => aiSay('bury')); break;
        case 'guest': beat(0.5, () => aiSay('survivors')); break;
        case 'perk': if (e.s !== s0) beat(0.4, () => {}); break;
        case 'poison': if (e.s === s0) beat(0.8, () => caption(`☠ ${zoneName(e.z)} corner poisoned (Æ6+): −1 output there.`, 'bad')); break;
        case 'defect': beat(1.0, () => caption(`${esc(U.st.col[e.cid].name)} leaves ${esc(nm(e.from))} for ${esc(nm(e.s))}.`)); break;
        case 'trait': if (e.s === s0) beat(0.6, () => { const c = U.st.col[e.cid]; caption(`${esc(c.name)} is ${aN(X.traits[c.trait].name)} ${esc(X.traits[c.trait].name)}: ${esc(X.traits[c.trait].text)}`); }); break;
        case 'skill': if (e.s === s0) beat(0.3, () => {}); break;
        case 'volunteer': if (e.s === s0) beat(0.8, () => caption(`${esc(U.st.col[e.cid].name)} goes below on the AI's errand.`)); break;
        case 'land': if (e.s === s0) beat(0.5, () => caption(`+${e.n} plots of land to open.`, 'good')); break;
        case 'req': if (e.s === s0 && !e.ok) beat(0.6, () => caption('The Supply Czar says no: no metal from the pot.', 'bad')); break;
        case 'over': flushPays(); flushTracks(); break;
      }
    }
    flushPays(); flushTracks();
    if (recap && !watching()) beat(0, recapModal);
  }

  // an election, in three sheets, all from the event, so what you read is exactly what was counted: who runs, the knockout (with every
  // count to check), and how the country shifts after it
  // the knockout as steps: the winner on top, below them whoever went out last. The lowest step comes in first
  function ladder(e, live) {
    const R = Object.fromEntries(e.run.map(c => [c.cid, c])), n = e.stages.length, W = ['Final', 'Last 4', 'Last 8'];
    const chip = (id, v, tie) => { const c = R[id]; return `<span class="rn${c.s === me() ? ' me' : ''}" style="--k:${seatCol(c.s)}" title="${esc(P(c.s).name)}"><i style="color:${X.tracks[c.k].color}">${X.tracks[c.k].icon}</i>${esc(c.name)}<small>${v}${tie ? ' tied' : ''}</small></span>`; };
    const rows = e.stages.map((g, i) => `<div class="rg" style="animation-delay:${live ? (i * .7).toFixed(1) : 0}s"><b>${i === n - 1 ? W[0] : e.stages.length - i === 2 ? W[1] : e.stages.length - i === 3 ? W[2] : 'Out first'}</b><div>${g.out.map(id => chip(id, g.votes[id], g.tie && g.votes[id] === g.votes[g.out[0]])).join('')}</div></div>`).reverse();
    const top = `<div class="rg top" style="animation-delay:${live ? (n * .7).toFixed(1) : 0}s"><b>★</b><div>${chip(e.win, n ? e.stages[n - 1].votes[e.win] : '')}</div></div>`;
    return `<div class="runs${live ? ' live' : ''}">${live ? rows.reverse().join('') + top : top + rows.join('')}</div><p class="tiny muted">The number: votes when they went out${e.stages.some(g => g.tie) ? ' (tied: HALCYON chose)' : ''}. Frame: ${SEATS.map(s => `<b style="color:${seatCol(s)}">${esc(shortNm(s))}</b>`).join(' ')}</p>`;
  }
  // how each of yours did: when they went out, how many votes short, and who still in the race stood closest to them (they shared voters)
  function howMine(e) {
    const R = Object.fromEntries(e.run.map(c => [c.cid, c])), n = e.stages.length, out = [];
    for (const c of e.run.filter(c => c.s === me()).sort((a, b) => e.rank.indexOf(a.cid) - e.rank.indexOf(b.cid))) {
      const i = e.stages.findIndex(g => g.out.indexOf(c.cid) >= 0); if (i < 0) { out.push(`<b>${esc(c.name)}</b> won!`); continue; }
      const g = e.stages[i], inn = Object.keys(g.votes).filter(x => g.out.indexOf(x) < 0), d = Math.min(...inn.map(x => g.votes[x])) - g.votes[c.cid], riv = R[inn.sort((a, b) => Math.hypot(R[a].at[0] - c.at[0], R[a].at[1] - c.at[1]) - Math.hypot(R[b].at[0] - c.at[0], R[b].at[1] - c.at[1]))[0]];
      out.push(`<b>${esc(c.name)}</b> ${i === n - 1 ? 'lost the final' : i === 0 ? 'went out first' : `made the last ${Object.keys(g.votes).length}`}, ${d ? `${d} vote${d === 1 ? '' : 's'} short` : 'in a tie'}. <b style="color:${seatCol(riv.s)}">${esc(riv.name)}</b> stood closest to them`);
    }
    return out.length ? `<h3>${watching() ? `${esc(P(me()).name)}'s people` : 'Your people'}</h3>${out.map(x => `<p class="small" style="margin:3px 0">${x}.</p>`).join('')}` : '';
  }
  function electionModal(e) {
    const tg = tagsOf(e.run.map(c => c.cid)), seen = { ok: () => { U.hush = 0; render(); } }, st = U.st, T3 = k => `<b style="color:${X.tracks[k].color}">${X.tracks[k].name}</b>`, nx = X.game.elections.find(r => r > st.round), R = Object.fromEntries(e.run.map(c => [c.cid, c])); let sc = 1;
    const xy = ([y, x]) => [+(x * sc).toFixed(1), +(-y * sc).toFixed(1)], fit = pts => { sc = 84 / Math.max(3, ...pts.map(p => Math.hypot(...p))); };
    // names on the map: moved apart so each can be read
    const marks = (ids, big) => { const used = []; return ids.map(id => { const c = R[id], [x0, y0] = xy(c.at); let x = x0, y = y0; for (let i = 1; i < 40 && used.some(q => Math.hypot(q[0] - x, q[1] - y) < (big ? 20 : 15)); i++) { x = x0 + i * Math.cos(i * 2.4); y = y0 + i * Math.sin(i * 2.4); } used.push([x, y]); return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x0}" y2="${y0}" stroke="#fff"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${big ? 9 : 7}" fill="${seatCol(c.s)}" stroke="${id === e.win && big ? '#f0dfb0' : '#fff'}" stroke-width="${id === e.win && big ? 3 : 1}"/><text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="7" font-weight="800" fill="#10161a" text-anchor="middle" dominant-baseline="central">${esc(st.col[id] ? tg[id] : c.name.slice(0, 3))}</text>`; }).join(''); };
    fit(e.run.map(c => c.at));
    modal({ html: `<h2>${e.run.length} people run for President</h2><table class="seatt runs"><tr><th></th>${TR.map(k => `<th style="color:${X.tracks[k].color}">${X.tracks[k].icon} ${X.tracks[k].name}</th>`).join('')}</tr>${SEATS.map(s => `<tr${s === me() ? ' class="me"' : ''}><th>${whoS(s)}</th>${TR.map(k => { const c = e.run.find(c => c.s === s && c.k === k); return `<td>${c ? `<b class="rn2 rn">${esc(c.name)}</b>` : '—'}</td>`; }).join('')}</tr>`).join('')}</table>${compass(marks(e.run.map(c => c.cid)))}
      <div class="wrow"><span>Everybody votes for whoever is <b>closest to them</b>. Then the lower half goes out, and we vote again.</span>${whyB(['vote'])}</div>`, ok: 'Count the votes' });
    const last = e.rank.slice(0, 2), w = R[e.win], fin = e.book.filter(v => st.col[v.id]), G = SEATS.filter(s => (e.greed || {})[s]); fit(last.map(id => R[id].at).concat(fin.map(v => v.p)));
    const map = compass(fin.map(v => { const p = xy(v.p), c = R[v.v[0]], q = c && xy(c.at); return `${c ? `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${v.v[0] === e.win ? '#f0dfb0' : '#6f8794'}" stroke-width="${v.v[0] === e.win ? 1.4 : .8}"/>` : ''}<circle cx="${p[0]}" cy="${p[1]}" r="3.6" fill="${seatCol(v.s)}" stroke="#0a141d"/>`; }).join('') + marks(last, 1));
    // where the final's votes came from, colony by colony
    const from = SEATS.map(s => { const l = fin.filter(v => v.s === s), n = l.filter(v => v.v[0] === e.win).length; return `<div class="b"><span>${whoS(s)}</span><i style="width:100%;background:linear-gradient(90deg,#f0dfb0 ${l.length ? 100 * n / l.length : 0}%,#33454f 0)"></i><b>${n} of ${l.length}</b></div>`; }).join('');
    const dist = (v, id) => { const c = R[id]; return CG.ballotFor(e, v).some(x => x.c.cid === id) ? CG.runDist(e, v, c).toFixed(1) : '✕'; };
    const book = `<p class="tiny">Votes each person got in every count: 2 from whoever they are closest to, 1 from whoever has them second.</p><table><tr><th></th>${e.stages.map(g => `<th>${Object.keys(g.votes).length} left</th>`).join('')}</tr>${e.rank.map(id => `<tr><td style="color:${seatCol(R[id].s)}">${esc(R[id].name)}</td>${e.stages.map(g => `<td${g.votes[id] != null && g.out.indexOf(id) < 0 ? ' class="v2"' : ''}>${g.votes[id] == null ? '' : g.votes[id]}</td>`).join('')}</tr>`).join('')}</table>
      <p class="tiny">The final: steps from each voter to the last two. The closer one gets 2 votes, the other 1. ✕: a zealot who would never vote for them.</p><table><tr><th></th>${last.map(id => `<th style="color:${seatCol(R[id].s)}">${esc(R[id].name)}</th>`).join('')}</tr>${fin.map(v => `<tr><td style="color:${seatCol(v.s)}">${esc(st.col[v.id].name.split(' ')[0])}</td>${last.map(id => `<td${v.v[0] === id ? ' class="v2"' : ''}>${dist(v, id)}</td>`).join('')}</tr>`).join('')}</table>`;
    const late = `style="animation-delay:${(e.stages.length * .7 + .4).toFixed(1)}s"`;
    // the winner has the top of the sheet, but shows only when the count is done; the maps and sums are one tap away
    modal({ cls: 'count', on: seen, html: `<h2>The votes are in</h2>${ladder(e, 1)}<div class="runs live winr"><p class="cnt" ${late}>Counting…</p><div class="rgw" ${late}><h2>★ President ${esc(e.name)}</h2><div class="woke">${w && st.col[w.cid] ? faceSvg(st.col[w.cid], X.tracks[w.k].color) : ''}<div>${T3(e.fac)} rules.<br>${esc(e.name)} lives in ${colonyOf(e.s)}, so ${e.s === you() ? '<b>you</b> do' : `${whoS(e.s)} does`} the President's jobs.${e.why ? `<br><span class="small">${esc(e.why)}.</span>` : ''}</div></div></div></div><div class="runs live"><div class="rgw" ${late}>${howMine(e)}</div></div>
      <details class="book"><summary>Check every vote</summary>${last.length > 1 ? `<h3>The final: ${esc(R[last[0]].name)} or ${esc(R[last[1]].name)}? ${whyB(['vote'])}</h3>${e.tie ? `<p class="small">◉ ${esc(e.tie.text)}.</p>` : ''}${map}<h3>Who voted for ${esc(e.name)}</h3><div class="bars">${from}</div><p class="tiny muted">Their first choice gets 2 votes, the other one 1.</p>` : ''}${G.length ? `<div class="wrow"><i class="ti">👀</i><span>Voters saw ${G.map(s => `${s === me() ? 'you' : esc(shortNm(s))}`).join(', ')} help themselves, so their people counted as further away</span>${whyB(['greed'])}</div>` : ''}${book}</details>` });
    // the shift: everybody, from where they stood to where they stand now. A gold ring: their mind is made up from now on
    const M = e.moved, op = CG.OPP[e.fac], was = e.book.filter(v => st.col[v.id]), now = v => CG.spot(CG.bel(st, st.col[v.id])), P2 = n => `<b>${n}</b> ${n === 1 ? 'person' : 'people'}`;
    if (!(M.to + M.dug + M.away)) return;
    fit(was.map(v => v.p).concat(was.map(now)));
    const arrows = was.map(v => { const a = xy(v.p), b = xy(now(v)), c = st.col[v.id], mv = a[0] !== b[0] || a[1] !== b[1], k = X.tracks[c.loyal].color, r = v.s === me() ? 5 : 3.4;
      return `<g opacity="${mv ? 1 : .45}">${mv ? `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${k}" stroke-width="2.4" stroke-opacity=".55"/>` : ''}<circle cx="${b[0]}" cy="${b[1]}" r="${r}" fill="${k}" stroke="${M.set.indexOf(v.id) >= 0 ? '#f0dfb0' : v.s === me() ? '#fff' : '#0a141d'}" stroke-width="${M.set.indexOf(v.id) >= 0 ? 2.6 : 1}">${mv ? `<animate attributeName="cx" from="${a[0]}" to="${b[0]}" dur="1.4s"/><animate attributeName="cy" from="${a[1]}" to="${b[1]}" dur="1.4s"/>` : ''}</circle></g>`; }).join('');
    const ms = M.set.filter(id => st.col[id].owner === me()).map(id => esc(st.col[id].name.split(' ')[0]));
    modal({ html: `<h2>${M.again ? `${X.tracks[e.fac].name} wins again` : `The country shifts`}</h2>${compass(arrows)}
      <div class="shift">${M.away ? `<p>${P2(M.away)} voted against it, are tired of it, and pull away toward ${T3(op)}.</p>` : ''}${M.to ? `<p>${P2(M.to)} voted for the winner and move${M.to === 1 ? 's' : ''} toward ${T3(e.fac)}.</p>` : ''}${M.dug ? `<p>${P2(M.dug)} for ${T3(op)} lost and dig${M.dug === 1 ? 's' : ''} in.</p>` : ''}${M.set.length ? `<p>🔒 <b>${M.set.length}</b> made up their mind for good${ms.length ? `. Yours: <b>${ms.join(', ')}</b>` : ''}.</p>` : ''}</div>
      <div class="wrow"><span class="small muted">Big dots are yours. ${nx ? `Next vote: round ${nx}.` : 'That was the last vote.'}</span>${whyB(['shift'])}</div>` });
  }
  // ---------- the map: missions roll out on the planet ----------
  const mcv = $('mapCv'), mg = mcv.getContext('2d');
  const MV = { sw: 0, sh: 0, dpr: 1, sc: 1, ox: 0, oy: 0, layerScale: 1 };
  U.crowd = new CM.Crowd();
  function mapResize() {
    const r = $('mid').getBoundingClientRect(), z = U.z || 1; MV.dpr = Math.min(2, (G.devicePixelRatio || 1) * z); MV.sw = Math.round(r.width / z); MV.sh = Math.round(r.height / z);
    if (!MV.sw) return; mcv.width = MV.sw * MV.dpr; mcv.height = MV.sh * MV.dpr;
    MV.sc = Math.min(MV.sw / CM.W, MV.sh / CM.H); MV.ox = (MV.sw - CM.W * MV.sc) / 2; MV.oy = (MV.sh - CM.H * MV.sc) * (phone() ? 1 : .72); // low, so the dice have the space above it
    MV.layerScale = Math.min(1.6, Math.max(0.5, Math.round(MV.sc * MV.dpr * 20) / 10));
  }
  const toScreen = p => ({ x: MV.ox + p.x * MV.sc, y: MV.oy + p.y * MV.sc });
  const QK = s => s === me() ? 'zenith' : ['dusk', 'verdant', 'forge', 'zenith'][SEATS.indexOf(s)];
  function syncCrowd(instant) {
    const st = U.st; if (!st) return;
    const out = [], groups = {};
    for (const c of Object.values(st.col)) {
      if (c.state !== 'awake') continue;
      const j = c.job, mid = j && /^m:/.test(j) ? j.slice(2) : null, outNow = mid && U.out[mid];
      const site = outNow ? CG.mdef(mid).site : 'colony', anchor = outNow ? CM.SITES[site] : CM.QUARTERS[QK(c.owner)];
      const gk = site + (outNow ? '' : c.owner); const grp = groups[gk] || (groups[gk] = { anchor, list: [] });
      grp.list.push({ key: c.id, kind: c.spec, col: seatCol(c.owner), place: site, act: outNow ? 'work' : 'idle', hurt: c.health < 2, small: !outNow });
    }
    for (const k of Object.keys(groups)) { const g = groups[k]; g.list.forEach((it, i) => { it.spot = CM.spotAt(g.anchor, i, g.list.length, it.small ? 10 : 15); out.push(it); }); }
    U.crowd.sync(out, instant);
  }
  function setMap(on) {
    U.map = on; document.body.classList.toggle('onmap', on); $('mapView').classList.toggle('on', on); $('viewBtn').textContent = on ? '⊞ Grid' : '🗺 Map'; $('viewBtn').title = on ? 'Back to your grid' : 'The planet map: where the missions go';
    if (on) { mapResize(); syncCrowd(true); }
    if (!on) $('mapMarks').innerHTML = '';
  }
  $('viewBtn').onclick = () => { setMap(!U.map); if (U.map) mapTags(); Snd.play('tap'); };
  function mapTags() {
    const st = U.st; if (!st || !U.map) return;
    const sent = st.step && !st.todo.some(t => /^(draft|deal|supply|announce|commit|muster|resolve)/.test(t)); // this round's crews are out
    const crewed = sent ? Object.keys(st.crews || {}).filter(m => (st.crews[m] || []).length) : [];
    const ms = crewed.length ? crewed : (st.trips || []).length ? st.trips : (st.run && st.run.length ? st.run : st.board) || []; // once crews are out, only where they went
    const W = $('mapView').clientWidth || 600, clampX = (p, m) => ({ x: Math.max(m, Math.min(W - m, p.x)), y: p.y });
    $('mapMarks').innerHTML = ms.map(mid => { const m = CG.mdef(mid), p = clampX(toScreen(CM.SITES[m.site]), 64); const n = sent ? ((st.crews || {})[mid] || []).length : 0, vn = !sent && st.draft && st.draft.r === st.round ? (st.tower || []).filter(t => t.loc === m.loc).length : 0; return `<div class="mtag" style="left:${p.x}px;top:${p.y - 6}px;--c:${m.job ? X.jobs[m.job].color : X.tracks[m.fac] ? X.tracks[m.fac].color : '#c9a24f'}">${m.job ? X.jobs[m.job].icon + ' ' : ''}${st.recAI === mid && !st.reckoned ? '◉ ' : ''}${st.recPres === mid ? '★ ' : ''}${esc(m.job && m.loc ? X.locs[m.loc].name : m.name.replace('The Hole: ', 'Hole: '))}${n ? ' · ' + n : vn ? ` · ${vn} vote${vn === 1 ? '' : 's'}` : ''}</div>`; }).join('') + U.dice.map(d => d.html).join('');
    // each name whole on the map, and none on top of another
    const M = $('mapView').getBoundingClientRect(), db = $('mapMarks').querySelector('.dicebox'), dr = db && db.getBoundingClientRect(), at = dr ? [{ l: dr.left, r: dr.right, t: dr.top, b: dr.bottom }] : []; for (const el of $('mapMarks').querySelectorAll('.mtag')) { let r = el.getBoundingClientRect(), dx = Math.max(0, M.left + 4 - r.left) - Math.max(0, r.right - M.right + 4), dy = 0; const hit = () => at.find(q => q.l < r.right + dx && q.r > r.left + dx && q.t < r.bottom + dy && q.b > r.top + dy); for (let i = 0; i < 8 && hit(); i++) dy = hit().b - r.top + 2; if (r.bottom + dy > M.bottom) dy = 0; if (dx || dy) { el.style.marginLeft = dx / (U.z || 1) + 'px'; el.style.marginTop = dy / (U.z || 1) + 'px'; } at.push({ l: r.left + dx, r: r.right + dx, t: r.top + dy, b: r.bottom + dy }); }
  }
  // how each trip went, why, and whose fault it was; and what it did to the Mission Czar's seat
  function reportModal(e) {
    const st = U.st, s0 = me();
    modal({ html: `<h2>How the trips went</h2>${e.rows.map(r => { const f = Tl.fault(st, s0, r); return `<div class="wrow big ${r.ok ? 'good' : 'bad'}"><i class="ti">${r.ok ? '✓' : '✗'}</i><span><b>${placeN(r.mid)}</b> ${nu(`<small>${r.sum} against ${r.tg}</small>`)}<br>${esc(f.t)}${f.blame ? ` <b style="color:${seatCol(f.blame)}">⚑ ${esc(nm(f.blame))}</b>` : ''}${needBar(r)}</span><button class="btn sm mathb" data-a="math" data-mid="${r.mid}">🎲 The math</button></div>`; }).join('')}
      ${(st.trips || []).filter(m => !e.rows.some(r => r.mid === m)).map(m => `<div class="wrow big"><i class="ti">○</i><span><b>${placeN(m)}</b><br>Nobody went.</span></div>`).join('')}<div class="wrow"><i class="ti">➤</i><span>${esc(Tl.czarSeat(st, s0, e))}</span>${whyB(['whose'])}</div>`, ok: 'Go on' });
  }
  function missionBeat(e, rw) {
    const m = CG.mdef(e.mid);
    // the haul in Andy's order: your crew's share first, then the pot, (the rest and a full success's bonus go to the pot; the card extras are handed out after)
    const icoL = o => Object.keys(o || {}).filter(k => o[k]).map(k => `${resIco(k)}${o[k]}`).join(' ');
    const mineH = rw && rw.own && rw.own[me()] ? `<b class="ok">You +${icoL(rw.own[me()])}</b>` : '';
    const haulH = rw ? [mineH, icoL(rw.pot) ? `Pot +${icoL(rw.pot)}` : ''].filter(Boolean).join(' · ') : '';
    beat(0.9, () => { if (!U.map) setMap(true); U.out[e.mid] = 1; syncCrowd(); U.dice = []; mapTags(); });
    const nmP = esc(m.job && m.loc ? X.locs[m.loc].name : m.name.replace('The Hole: ', 'Hole: ')), many = e.rolls.length + e.extra.length > 8 ? ' many' : '';
    const boxH = h => { U.dice = [{ r: U.st.round, html: `<div class="dicebox${many}" style="--c:${m.job ? X.jobs[m.job].color : '#c9a24f'}"><b class="small">${m.job ? X.jobs[m.job].icon + ' ' : ''}${nmP}</b>${h}</div>` }]; mapTags(); }; // above the map, clear of its names
    beat(1.3, () => { boxH(`<div class="dr">${e.rolls.map(r => `<span class="die roll" style="border:2px solid ${seatCol(r.s)}">${PIP[1 + Math.floor(Math.random() * 6)]}</span>`).join('')}</div><div class="tiny muted">needs ${e.tg}</div>`); Snd.play('dice'); });
    beat(e.seats.indexOf(me()) >= 0 ? 2.6 : 1.9, () => {
      const st = U.st, rows = e.rolls.map(r => `<span class="die land" style="border:2px solid ${seatCol(r.s)}" title="${esc(st.col[r.cid].name)} rolls ${r.d}">${PIP[r.d]}</span>`).join('') + e.extra.map(x => `<span class="die land">${PIP[x.d]}</span>`).join('');
      const res = e.great ? '<span class="ok">Full success!</span>' : e.ok ? '<span class="ok">Success</span>' : '<span class="badc">Failed</span>';
      boxH(`<div class="dr">${rows}</div><div class="deq">${eqH(e, 1)}</div>${needBar(e)}<div class="res">${res}</div>${e.accident ? `<div class="tiny badc" title="danger die ${e.hz}; ${e.dg} or under hurts someone">⚠ Somebody gets hurt</div>` : ''}${haulH ? `<div class="tiny haul">${haulH}</div>` : ''}`);
      Snd.play(e.ok ? 'good' : 'bad'); Snd.play('land');
      const mine = e.seats.indexOf(me()) >= 0; if (mine) caption(`${nmP}: ${nu(`${e.sum} against ${e.tg}. `)}${e.great ? 'A full success!' : e.ok ? 'Success.' : 'Failed.'}${e.hungry ? ` ${e.hungry === e.rolls.length ? 'They all' : nu(e.hungry) + wo('Some')} went hungry.` : ''}${e.mood && e.mood.n < 0 ? (!e.ok && e.sum - e.mood.n >= e.tg ? ' They argued, and that sank it.' : ' They argued.') : ''}`, e.ok ? 'good' : 'bad');
    });
  }
  // a roll adds up in front of you: the dice, then what is added and why, then the score, then what it had to reach
  const PIP = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const mathOf = q => { const M = q.math || { rolls: q.rolls, extra: q.extra, mood: (q.mood || { n: 0 }).n, tp: q.tp }, sum = a => a.reduce((x, y) => x + y, 0); return { M, dice: sum(M.rolls.map(r => r.d)) + sum(M.extra.map(r => r.d)), skill: sum(M.rolls.map(r => r.fed != null ? r.fed : r.b)), hungry: -sum(M.rolls.map(r => r.lack || 0)), mood: M.mood, sum: q.sum, tg: q.tg }; };
  const eqH = (q, br) => { const m = mathOf(q); return `<span>Dice <b>${m.dice}</b></span><span class="ok">People +<b>${m.skill}</b></span>${m.hungry ? `<span class="badc">Hungry −<b>${-m.hungry}</b></span>` : ''}${m.mood ? `<span class="${m.mood > 0 ? 'ok' : 'badc'}">${m.mood > 0 ? 'Got along +' : 'Argued −'}<b>${Math.abs(m.mood)}</b></span>` : ''}<span class="tot">= <b>${m.sum}</b></span>${br ? `<span class="muted">needs <b>${m.tg}</b></span>` : ''}`; };
  const needBar = q => { const top = Math.max(q.sum, q.tg) * 1.12; return `<div class="nbar ${q.ok ? 'ok' : 'no'}" title="${q.sum}, and it needed ${q.tg}"><i style="width:${clamp(100 * q.sum / top, 2, 100)}%"></i><u style="left:${100 * q.tg / top}%"></u></div>`; };
  const PARTW = { skill: 'skill', job: 'right job', tech: 'tools', vein: 'knows this vein', buildings: 'buildings', blueprint: 'blueprint', nature: 'their nature', core: 'the core' }, TPW = { place: 'for the place itself', cold: 'because the planet gets colder', harder: 'because HALCYON makes it harder' };
  function mathSheet(mid) {
    const st = U.st, r = (st.tripRows || []).find(x => x.mid === mid && x.math); if (!r) return; const m = mathOf(r), f = c => esc((st.col[c] || { name: '?' }).name.split(' ')[0]);
    const line = a => { const t = a.d + a.b; return `<div class="mrow"><i class="dot" style="background:${seatCol(a.s)}"></i><b>${f(a.cid)}</b><span class="die sm">${PIP[a.d]}</span><span class="mp"><span>${a.d} on the die</span>${a.p.map(([k, n]) => `<span class="${n < 0 ? 'badc' : 'ok'}">${sgn(n)} ${PARTW[k]}</span>`).join('')}${a.lack ? `<span class="badc">−${a.lack} hungry</span>` : ''}</span><b class="mt">${t}</b></div>`; };
    const el = $('why'); U.why = { math: `<div class="whybox math"><b class="wh">${placeN(mid)}: the math</b><div class="deq big">${eqH(r)}</div><div class="small need">It needed <b>${r.tg}</b>: ${m.M.tp.map(([k, n]) => `${n} ${TPW[k]}`).join(', plus ')}. ${r.ok ? `So it worked${r.sum > r.tg ? `, with ${r.sum - r.tg} to spare` : ''}.` : `So it fell ${r.tg - r.sum} short.`}</div>${needBar(r)}${SEATS.map(s => m.M.rolls.filter(x => x.s === s).map(line).join('')).join('')}${m.M.extra.map(x => `<div class="mrow"><i class="dot" style="background:${seatCol(x.s)}"></i><b>Extra die</b><span class="die sm">${PIP[x.d]}</span><span class="mp">${esc(nm(x.s))}'s buildings</span><b class="mt">${x.d}</b></div>`).join('')}${m.mood ? `<div class="mrow"><i class="dot"></i><b>Together</b><span class="mp">${m.mood > 0 ? 'they got along' : 'they argued'}</span><b class="mt">${sgn(m.mood)}</b></div>` : ''}<div class="wb"><button class="btn sm go" data-a="whyx">I get it</button></div></div>` };
    whyDraw(); el.querySelector('.whybox').scrollTop = 0;
  }
  U.mathSheet = mathSheet;

  // ---------- the guided tour (first game; again from the menu) ----------
  const TOUR = [
    ['#grid', 'This is your colony: a 6×6 grid. The middle is open; the striped edge opens later. Each 3×3 corner collects Aether (dirty air). At 6 it turns poison, at 12 it chokes, and all of it together makes the Volcano bite harder. Beside a Relay a building pays less power; beside a Vault the Volcano can\'t switch it off.'],
    ['#pot', 'The shared pot. Everyone\'s buildings pay water, food and energy in, everyone eats and drinks from it, and every trip takes supplies from it. Metal for building is your own.'],
    ['#seesaw', 'The seesaw: HALCYON at one end, our own way at the other. Lean on HALCYON and it helps after the Volcano; go our own way and it bites too. It never scores.'],
    ['#mood', 'How the colony leans, what HALCYON does because of it, and the last few pushes on the seesaw.'],
    ['#tower', 'The Volcano: a cube for every card played, by colour; they stay until drawn. Below, per colour: cubes left, who controls it, and which is last (pays nothing at the end). Æ is all the dirty air, and how hard it makes the Volcano bite. Tap for all ten events.'],
    ['#meBox', 'Your secret goal (only you see it), your standing (seats and votes, not points), the AI meter, and Latest: each gain and loss, short.'],
    ['#forecast', 'Seats: who holds each Czar seat next round, and who wins the next vote. It moves as you plan; point at a choice to see what it would change.'],
    ['#tabs [data-t="seats"]', 'Seats: who holds each Czar seat next round, and who wins the next vote, as you plan.'],
    ['#threatBox', 'What your Scientists found out. Spend it on the tech tree in the Build step. Tap to see the tree.'],
    ['#rivals', 'Your three rivals: bots with a strong lean, or people playing online. Tap a grid to see it full size.'],
    ['#now', 'The 💡 line says what to do next. Each choice below carries chips: green helps you, red costs you, dashed is the shared pot, ⚄ is the odds.']
  ];
  function startTour() { U.tourAt = 0; tourStep(0); }
  function endTour() { U.tourAt = 99; $('coach').hidden = true; document.querySelectorAll('.coachon').forEach(x => x.classList.remove('coachon')); try { localStorage.setItem('cg:toured', '1'); } catch (e) { /* blocked */ } }
  function tourStep(d) {
    U.tourAt += d || 0;
    document.querySelectorAll('.coachon').forEach(x => x.classList.remove('coachon'));
    while (U.tourAt < TOUR.length) { const el = document.querySelector(TOUR[U.tourAt][0]); if (el && el.offsetParent) break; U.tourAt++; }
    if (U.tourAt >= TOUR.length) return endTour();
    const [sel, txt] = TOUR[U.tourAt], el = document.querySelector(sel), c = $('coach'); el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect();
    el.classList.add('coachon'); c.hidden = false;
    const below = r.bottom + 170 < innerHeight, x = clamp(r.left, 8, innerWidth - 350), y = below ? r.bottom + 8 : Math.max(8, r.top - 170);
    c.innerHTML = `<div class="coachbox" style="left:${x}px;top:${y}px"><p style="margin:0 0 8px">${esc(txt)}</p><div class="row" style="margin:0"><button class="btn sm" data-a="tourEnd">Skip tour</button><button class="btn sm" data-a="tourNext">${U.tourAt >= TOUR.length - 1 ? 'Got it' : 'Next'}</button></div></div>`;
    { const b = c.querySelector('.coachbox'), q = b.getBoundingClientRect(); if (q.bottom > innerHeight - 6) b.style.top = Math.max(6, innerHeight - 6 - q.height) + 'px'; if (q.top < 6) b.style.top = '6px'; } // always on the screen, Next and all
  }
  U.startTour = startTour;

  // ---------- menu, help, log ----------
  function logSheet() {
    const st = U.st;
    const mine = U.notes.slice().reverse();
    modal({ dismiss: 1, html: `<h2>What happened</h2><div style="max-height:60vh;overflow:auto">${mine.length ? `<h3 style="font-size:15px;margin:4px 0">To you, and why</h3>${mine.map(n => `<div class="small" style="margin:3px 0;${n.rv ? 'color:var(--dim)' : ''}"><span class="muted">r${n.r}</span> ${n.h}</div>`).join('')}<h3 style="font-size:15px;margin:10px 0 4px">The colony</h3>` : ''}${st.log.slice().reverse().map(l => `<div class="small" style="margin:3px 0;${l.big ? 'font-weight:600' : 'color:var(--dim)'}"><span class="muted">r${l.r}</span> ${esc(l.text)}</div>`).join('')}</div>`, ok: 'Close' });
  }
  function howTo() {
    const p = (h, t) => `<p><b>${h}</b> ${t}</p>`;
    modal({ dismiss: 1, html: `<h2>How to play</h2>
      ${p('How you win.', `After round ${X.game.rounds}, count the cubes left in the Volcano by colour. The 3 biggest colours pay; the smallest pays nothing. Each colour's cubes go to the 3 leaders who control it most, split 1/2, 1/3, 1/6. You control a colour with your people of that colour who are awake, plus the buildings one of them runs. Add your secret goal (up to ${X.goalPts[2]} points).`)}
      <h3>A round</h3>
      ${p('1. Wake.', `You start with ${X.game.startAwake} people and can have ${X.game.cap}. Each round you pick who wakes. They wake as a Civilian for free, or with a job for ${X.wakeAs} metal.`)}
      ${p('2. Vote with 3 cards.', `You get ${X.draft.hand} cards. Play 1, pass the rest on, and do that 3 times. The last card is thrown away. Each card is a vote for a place. What it gives becomes a prize there, and it drops a cube of its colour in the Volcano. Nobody is sent yet.`)}
      ${p('3. Supplies.', `The Supply Czar looks after food and water. They say which places get packs, and how many. 1 pack is 1 food and 1 water, and feeds ${X.need ? CG.packFeeds(U.st || { law: null }) : 6} people. If the colony runs out of food or water at the end of a round, they lose the seat.`)}
      ${p('4. The trips.', `The Mission Czar sees the votes and the packs, and announces up to ${X.trips} trips. They can't move packs. If they send a trip that got none and it fails, it is the Mission Czar's fault, and the game says so. If more than half of a round's trips fail, they lose the seat.`)}
      ${p('5. Send your people.', `Everybody at the same time, in secret: each of your people goes on a trip, runs a building, or learns a job. Hungry people roll ${X.lack.dice} lower. A building teaches the jobs it uses: a Civilian learns the job, somebody who has it goes up a level (3 is the top).`)}
      ${p('How strong is a group?', `Add up your people: ${X.strength.regular} for a Civilian, ${X.strength.job} for somebody with a job, ${X.strength.right} for the right job for that trip. (A Scientist is right at the Hole, the Wreck and HALCYON's trip.)`)}
      ${p('6. Results.', `Each person rolls a die and adds their level. If the trip works, your people bring home a share first (1 of each thing for every ${X.haul.per} strength) and the pot gets the rest. Then the prizes, up to ${X.prizes}: what the cards give, the bonus of a full success and any find. The strongest group picks first, then the second, and the third takes what's left. The fourth gets none. If two went, the first gets two. Go alone and you take them all. If leaders tie, the President says who picks first.`)}
      ${p('7. Trade.', `Offer swaps to the other leaders: ${X.market.offers} a round. You can also make 1 private deal, with HALCYON or the rebels. 1 time in ${X.market.found} it comes out.`)}
      ${p('8. Build and learn.', `Spend metal on buildings and research on the tech tree.`)}
      ${p('9. Eat, then the Volcano.', `Everybody eats and drinks from the pot. Then 2 cubes come out of the Volcano. First the Aether bites: the more dirty air on the four grids, the harder (hard from ${X.aether.restless}, very hard from ${X.aether.angry}), on whoever the President picks. Then HALCYON answers the same two cubes, and the President picks again. If the colony leans on it by ${X.lean.gift} or more, it gives a reward instead: ${X.lean.reward} metal, to whoever the President picks.`)}
      <h3>The jobs</h3>
      <p>${X.SPECS.concat(['civilian']).map(k => `<b>${X.specs[k].icon} ${esc(X.specs[k].name)}</b>`).join(' · ')}</p>
      ${p('Scientists', `bring research home from trips that work: planet research from the Hole, old colony research from the Wreck, AI research from HALCYON's own trip (◉). From level 2 they bring 2. A staffed Research Lab makes everything on the tree cost 1 less.`)}
      ${U.st ? techTree(0) : `<div class="ttree">${X.RK.map(k => `<div class="tcol" style="--k:${X.research[k].color}"><div class="th3">${X.research[k].icon} ${esc(X.research[k].full)}</div>${X.TECHS.filter(id => X.techs[id].kind === k).map(id => `<div class="tt have"><b>${esc(X.techs[id].name)} <i>${X.techs[id].cost}</i></b><span>${esc(X.techs[id].text)}</span></div>`).join('')}</div>`).join('')}</div>`}
      <h3>The rest</h3>
      ${p('Your grid.', 'The middle 4×4 starts open. A building beside a Power Relay pays 1 less power; beside a Waste Vault the Volcano can\'t switch it off. Each corner collects Aether: at 6 it turns poison and buildings there make 1 less. Scrap or replace an old building in the Build step for half its metal back.')}
      ${p('Bosses.', `The four sides (${TR.map(trI).join(' ')}) trust you more or less. Trust picks the Czars; it is not points. The President is one of our people, voted in every 2 rounds from round 1. Their leader makes a law and does the job of any empty seat. If a leader helps themselves with a seat, whoever they put up next counts as ${X.greed.step} steps further from every voter, each time. Tap a seat to see how to get it, and who is close.`)}
      ${p('Your advisors.', `${Tl.WHO.map(w => `${w.n} ${w.job}`).join(', ')}. Tap 💬 Advisors any time, or follow their tip at a choice.`)}
      ${p('Your secret goal.', `You are dealt one of 6. After round 3 you pick its side, HALCYON's or our own. Only you see it; it pays ${X.goalPts.join(', ')} at its three steps.`)}
      ${p('The seesaw.', 'HALCYON at one end, our own way at the other. Cards push it, and so do HALCYON\'s trip, its orders, the finds you hide or show, the buildings you choose and AI techs. It never scores.')}
      ${p('Beliefs.', `Everyone holds four beliefs, from 0 to ${X.beliefs.max}, drawn as a shape. The line nearest the middle of the shape is their side. A good trip pulls each of them 1 toward the side of who they went with; after ${X.beliefs.friendAt} good trips together two people are friends, and a friend pulls 2. When a side is hurt, somebody on each grid who already leans that way is pulled 1.`)}
      ${p('Zealots.', `At ${X.beliefs.hard} somebody's mind is made up for good. They add 1 to a trip to their own side's place and take 1 off at the opposite side's; two zealots from opposite sides take off 3. They cheer (+1 trust) when you help their side and boo (−1) when you hurt it.`)}
      ${p('Getting along.', `On a trip we take the average steps between everybody who goes: under ${X.beliefs.crew[0][0]} adds 1 to the roll; ${X.beliefs.crew[1][0]}, ${X.beliefs.crew[2][0]} and ${X.beliefs.crew[3][0]} or more take off 1, 2 and 3.`)}
      ${p('Votes.', 'Every second round each leader puts up one of their people for every side they have somebody on, up to 16 in all. Everyone gives 2 votes to the person running who stands closest to them and 1 to the next. The half with the fewest votes goes out and everyone votes again: 8, 4, 2, 1. No luck in it; HALCYON breaks ties. The last one is President: their side rules, and the leader of their colony does the President\'s jobs. Then the country shifts: the winner\'s voters move toward the side that won, and if it won twice running, those who voted against it pull away.')}
      ${p('Who you may hurt.', 'Whoever hands out harm, blame or a dark building picks from the 2 leaders who stand farthest from them. The closest one is safe. If you hurt somebody from your own side, they turn to the opposite side, even a zealot; the Volcano spares your side while there is anybody else to hit. Tap ◈ in the Seats box to see where everybody stands.')}
      ${p('Alone or online.', 'Alone, the three rivals are bots. Online, 2 to 4 people share a room, each on their own screen, and bots take the empty seats. The game names who it is waiting on.')}` , ok: 'Close' });
  }
  const watchersH = () => { const l = ((U.net && U.net.room.doc && U.net.room.doc.watch) || []).map(x => x.name); return l.length ? `<p class="small">👁 Came to watch: ${esc(l.join(', '))}</p>` : ''; };
  function menu() {
    modal({ cls: 'menu', dismiss: 1, html: `<h2>Menu</h2><p class="small muted">Seed ${U.st.seed} · round ${U.st.round}${U.net ? ` · room ${esc(U.net.code)}` : ''}</p>${watchersH()}`, btns: [...(U.net ? [{ id: 'wlink', t: '👁 Copy a link to watch' }] : []), { id: 'how', t: 'How to play' }, { id: 'tour', t: 'Show me around' }, { id: 'log', t: 'What happened' }, { id: 'nums', t: 'Numbers: ' + (U.nums ? 'on' : 'off') }, { id: 'speed', t: 'Speed: ' + U.speed + '×' }, { id: 'fast', t: 'Fast bots: ' + (U.fastBots ? 'on' : 'off') }, { id: 'snd', t: 'Sound: ' + (Snd.on ? 'on' : 'off') }, ...(watching() ? [{ id: 'unwatch', t: 'Stop watching' }] : U.net ? [{ id: 'away', t: 'Leave for now' }, { id: 'leave', t: 'Leave for good' }] : [{ id: 'quit', t: 'Save and quit' }]), { id: 'ok', t: 'Back to the game', go: 1 }],
      on: { nums: () => setNums(!U.nums), speed: () => cycleSpeed(), how: howTo, tour: () => startTour(), log: logSheet, fast: () => { U.fastBots = !U.fastBots; try { localStorage.setItem('cg:fast', U.fastBots ? 'on' : 'off'); } catch (e) { /* blocked */ } caption('Fast bots: ' + (U.fastBots ? 'on' : 'off')); }, snd: () => { Snd.set(!Snd.on); }, quit: () => { saveNow(); toTitle(); }, wlink: () => copyWatch(), unwatch: () => stopWatching(), away: () => { netAway(); }, leave: () => leaveConfirm() } });
  }
  $('menuBtn').onclick = () => { if (U.st) menu(); };
  function setNums(on) { U.nums = !!on; document.body.classList.toggle('nums', U.nums); $('numBtn').setAttribute('aria-pressed', U.nums ? 'true' : 'false'); try { localStorage.setItem('cg:nums', U.nums ? 'on' : 'off'); } catch (e) { /* blocked */ } if (U.st) render(); }
  { let on = false; try { on = localStorage.getItem('cg:nums') === 'on'; } catch (e) { /* blocked */ } U.nums = on; document.body.classList.toggle('nums', on); $('numBtn').setAttribute('aria-pressed', on ? 'true' : 'false'); }
  U.setNums = setNums;
  $('numBtn').onclick = e => { e.stopPropagation(); setNums(!U.nums); Snd.play('tap'); caption(U.nums ? 'Every number is showing' : 'Numbers are hidden. Tap 123 to see them'); };
  function pause() {
    if (!U.st || !GS || !GS.pauseSheet) return;
    U.paused = true; saveNow();
    if (watching()) { U.paused = false; return menu(); }
    if (U.net) return GS.pauseSheet({ title: 'Paused on this screen', text: 'The others play on, and the bots keep their turns: the colony waits only when it is your move. Leave now and come back from Continue on the start screen.', resume: () => { U.paused = false; }, quit: () => { U.paused = false; netAway(); }, quitLabel: 'Leave for now' });
    GS.pauseSheet({ title: 'Paused', text: 'Your colony is saved after every move. HALCYON will wait.', resume: () => { U.paused = false; }, quit: () => { U.paused = false; saveNow(); toTitle(); }, quitLabel: 'Save and quit' });
  }
  U.pause = pause;
  $('lawBox').onclick = () => { const st = U.st; if (!st || !st.law) return; const l = lawDef(st.law.id); modal({ dismiss: 1, html: `<h2>⚖ ${esc(l.name)}</h2><p>${esc(l.text)}</p><p class="small muted">Passed by ${esc(nm(st.law.by))} in round ${st.law.round}, for ${esc(X.tracks[l.fac].name)}. Next election: round ${X.game.elections.find(r => r > st.round) || 'none'}.</p>`, ok: 'Close' }); };
  $('rnd').onclick = () => { if (U.st) { U.why = { chain: Tl.ladder(U.st, me(), 'best'), n: 1 }; whyDraw(); } };
  $('pot').onclick = () => { if (U.st) potSheet(); };
  $('seesaw').onclick = () => {
    const st = U.st; if (!st) return;
    const L = st.lock === st.round, E = CG.evCols(st), k = E.cols.ai;
    modal({ dismiss: 1, html: `<h2>The seesaw</h2><p>HALCYON at one end (◉), our own way at the other (⚑). It never scores.${L ? ' <b>🔒 Locked for this round\'s draw.</b>' : ' It locks after the build, before the Volcano draws.'}</p>
      <p><b>Now ${esc(moodLabel(st.doubt))}.</b> After the Volcano, HALCYON would ${k === 'gift' ? `<b class="ok">give a reward</b>: ${X.lean.reward} metal to whoever the President picks` : `<b class="badc">bite ${Tl.HARD[k]}</b>, on whoever the President picks`}.</p>
      <p class="small">Lean on it by ${X.lean.gift} or more and it gives a reward. Go our own way by ${X.lean.restless} or more and it bites hard, by ${X.lean.angry} or more very hard.</p>
      <p class="small"><b>Toward HALCYON ◉:</b> its cards, people on its trip, an order obeyed, a find buried, a heavy building, a poisoned corner, metal fed to it. <b>Toward our own way ⚑:</b> those cards, nobody on its trip, an order defied or told, a find shown, a clean building, Aether cleared, a shortage, AI techs.</p>`, ok: 'Close' });
  };
  $('tHow').onclick = howTo;

  // ---------- saving ----------
  function saveInfo() { const st = U.st; return { label: `CryoNation · round ${st.round}`, detail: `${proj(me())} points so far` }; }
  function payload() { return RAW && !U.net && !RAW.over && !U.ended ? { st: RAW, was: U.was, notes: U.notes.slice(-150) } : null; }
  function saveNow() { const p = payload(); if (p && GS) GS.saveLocal(p, saveInfo()); }
  U.saveNow = saveNow;
  // who an online game is waiting on (the shelf's "your turn" alerts): the person whose step it is
  if (GS) { GS.whoMoves = d => { const g = d && d.game; if (!g || g.over || !g.step) return []; return (d.people || []).filter(x => !x.gone && (g.step.who === x.seat || CG.stepFor(g, x.seat))).map(x => x.cid); }; GS.autosave(payload, () => saveInfo(), 10000); }
  function cycleSpeed() { U.speed = U.speed === 1 ? 2 : U.speed === 2 ? 4 : 1; try { localStorage.setItem('cg:speed', String(U.speed)); } catch (e) { /* blocked */ } $('spd').textContent = U.speed + '×'; caption(`Speed ${U.speed}×`); }
  $('spd').onclick = e => { e.stopPropagation(); cycleSpeed(); Snd.play('tap'); };

  // ---------- start, continue, end ----------
  function toTitle() { if (U.net) netStop(); U.st = null; U.ended = false; U.mq = []; U.modal = null; U.beats = []; $('modal').classList.remove('on'); $('title').style.display = 'flex'; document.body.classList.remove('reck'); if (U.card) U.card.render && U.card.render(); }
  function start(st, opts) {
    opts = opts || {};
    U.st = st; U.ended = false; U.mq = []; U.modal = null; U.beats = []; U.beatUntil = 0; U.plan = {}; U.planKey = null; U.selC = null; U.bsel = null; U.disp = {}; U.out = {}; U.dice = []; U.pbSel = null; U.crowd = new CM.Crowd(); U.notes = (opts.notes || []).slice(); U.sshow = null; U.sdelta = null; U.hush = 0; U.roomK = ''; U.replacing = null; 
    $('modal').classList.remove('on'); $('title').style.display = 'none';
    U.why = null; whyDraw(); U.whys = []; U.was = opts.was || (st.round ? CG.tell.snap(st, me()) : null);
    setMap(false);
    requestAnimationFrame(() => { render(); aiSay('round'); });
    if (opts.fresh) openSheet();
    saveNow();
  }
  // the opening sheet: who wakes with you (one person: at the start; online: when your line-up's turn comes)
  function openSheet() {
    const st = U.st;
    if (st.step && st.step.k === 'wake' && st.step.open && st.step.who === me() && U.openShown !== st.seed + ':' + me()) {
      U.openShown = st.seed + ':' + me();
      const step = st.step; U.wsel = step.cur.slice(); U.wselKey = st.round + ':' + step.opts.join();
      modal({ cls: 'ai', wake: 1, html: `<h2>Good morning.</h2><p style="font-family:var(--serif);font-style:italic">“I am HALCYON. You are home. Choose who wakes with you.”</p><div id="wopen">${openBody(step)}</div><p class="small">10 rounds. Rivals: ${SEATS.filter(x => x !== me()).map(x => { const ln = CG.leanOf(st, x); return `${who(x)}${CG.isHuman(st, x) ? ' 👤' : ''}${ln ? ' ' + trI(ln) : ''}`; }).join(' · ')}</p>`, ok: 'Wake up',
        on: { ok: () => { act({ type: 'wake', ids: (U.wsel && U.wsel.length === step.n ? U.wsel : step.cur).slice() }); U.wsel = null; } } });
    }
  }
  U.start = start;
  $('tNew').onclick = () => {
    Snd.unlock(); if (U.net) netStop();
    const sv = GS && GS.loadLocal && GS.loadLocal();
    if (sv && sv.payload && !TEST && !confirm('Start a new colony? Your saved one will be replaced.')) return;
    const seed = +(qs.get('seed') || 0) || ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    start(CG.newGame(seed, {}), { fresh: true });
  };
  $('tSound').onclick = () => { Snd.set(!Snd.on); $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off'); };
  $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off');
  function resume(sv) {
    const p = sv && sv.payload; if (!p || !p.st || p.st.game !== 'cryonation-grid') return;
    // a colony saved under the old rules plays by rules that are gone: say so, and start fresh
    if (CG.retired(p.st)) { if (GS && GS.clearLocal) GS.clearLocal(); modal({ html: '<h2>A colony from an older version</h2><p>This save was made before the rules changed (one Supply Czar for food and water, supplies for each trip, trading, and everybody chooses at the same time). It can\'t carry on, sorry.</p><p class="small muted">Start a new colony from the title screen.</p>', ok: 'OK' }); if (U.card && U.card.refresh) U.card.refresh(); return; }
    if (U.net) netStop(); start(p.st, { was: p.was || null, notes: p.notes || [] });
  }
  if (GS && GS.mountContinue) U.card = GS.mountContinue($('tMenu'), { local: resume, room: code => { showOnline(true); joinRoom(code); } });
  if (onShelf) $('back').hidden = false;
  $('titleGrid').innerHTML = Array.from({ length: 36 }, (_, i) => { const x = i % 6, y = Math.floor(i / 6), open = x >= 1 && x <= 4 && y >= 1 && y <= 4; const cols = { 8: LINE_COL.o2, 9: LINE_COL.food, 14: LINE_COL.energy, 15: LINE_COL.energy, 20: LINE_COL.metal, 21: LINE_COL.metal, 27: LINE_COL.waste }; return `<i style="background:${cols[i] || (open ? '#2c3d46' : '#16202a')}"></i>`; }).join('');

  function endGame() {
    if (U.ended) return; U.ended = true;
    const st = U.st, fin = st.final || CG.standings(st), place = fin.findIndex(x => x.s === me()) + 1, mx = Math.max(1, ...fin.map(x => x.score)), S = st.stats, C = CG.control(st);
    Snd.play('over');
    const W = watching(), head = st.winner === you() ? 'You lead the colony' : `${esc(P(st.winner).name)} leads the colony`;
    const myT = (fin.find(x => x.s === me()) || {}).score;
    const sumH = s => { const T = fin.find(x => x.s === s).score; return `<div class="score endsum" data-s="${s}" data-total="${T}">${CG.scoreParts(st, s).map(x => `<div class="sl" data-n="${x.n}"${x.j ? ` data-job="${x.j}" style="border-left:3px solid ${X.jobs[x.j].color};padding-left:4px"` : ''}><span>${esc(s === you() ? x.t : x.t.replace(/[Yy]our control/g, 'control').replace(/[Yy]our (secret )?goal/g, 'Secret goal'))}</span><b>${x.n > 0 ? '+' : x.n < 0 ? '−' : ''}${Math.abs(x.n)}</b></div>`).join('')}</div>`; };
    const rivals = fin.filter(x => x.s !== you()).map(x => `<details><summary><b style="color:${seatCol(x.s)}">${esc(nm(x.s))}</b>: ${x.score}</summary>${sumH(x.s)}</details>`).join('');
    modal({ cls: st.winner === you() ? 'good' : '', html: `<h2>${head}</h2><p class="small">The Volcano settles. The 3 colours with the most cubes left paid their cubes out (1/2, 1/3, 1/6) to the leaders who control them; ${C.noPay.length ? C.noPay.map(j => esc(X.jobs[j].name)).join(' and ') + (C.rule === 'drawn' ? ' tied for the fewest left but had more drawn out, so it is last and pays nothing' : C.rule === 'tied' ? ' tied for the fewest left (and drawn out), so none of them pays' : ' had the fewest and paid nothing') : 'every colour paid'}. Then each secret goal paid.</p>
      <div class="bars">${fin.map(x => `<div class="b"><span style="color:${seatCol(x.s)};font-weight:700">${esc(nm(x.s))}</span><i style="width:${Math.max(3, 100 * Math.max(0, x.score) / mx)}%;background:${seatCol(x.s)}"></i><b>${x.score}</b></div>`).join('')}</div>
      ${W ? '' : `<h3>Your score: ${myT}</h3>${sumH(me())}`}
      <div class="small" style="margin-top:6px">How ${W ? 'they' : 'the others'} scored (their secret goals revealed):${rivals}</div>
      <p class="small">${W ? '' : `You came ${['', 'first', 'second', 'third', 'fourth'][place]}. `}The colony built ${S.built} buildings; ${S.killed} died, ${S.hurt} were wounded; ${S.trained} learned a job or got better; ${S.techs} techs were learned. ${CG.living(st).length} are alive.</p>`,
      btns: [{ id: 'log', t: 'What happened' }, { id: 'again', t: U.net ? 'Leave the room' : 'New colony' }, { id: 'title', t: 'Title', go: 1 }],
      on: { log: () => { logSheet(); }, again: () => { if (W) { stopWatching(); return; } if (U.net) { netAway(true); return; } start(CG.newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0, {}), { fresh: true }); }, title: () => { if (W) stopWatching(); else if (U.net) netAway(true); else toTitle(); } } });
    if (W) return; // a watcher has no result to record
    if (U.net) { if (GS) GS.forgetRoom(U.net.code); try { sessionStorage.removeItem('cg:room'); } catch (e) { /* blocked */ } }
    else if (GS) GS.clearLocal();
    let name = 'You', cid = 'local'; try { name = (JSON.parse(localStorage.getItem('arcade:profile') || '{}').name) || 'You'; cid = localStorage.getItem('arcade:cid') || 'local'; } catch (e) { /* blocked */ }
    const people = U.net && U.net.room.doc ? U.net.room.doc.people || [] : [];
    const detail = { type: 'arcade:result', v: 1, game: 'cryonation-grid', matchId: U.net ? 'room-' + U.net.code + '-' + st.seed : 'local-' + st.seed, mode: U.net ? 'online' : 'bots', rounds: st.round,
      players: fin.map((x, i) => U.net && CG.isHuman(st, x.s) ? { name: P(x.s).name, cid: (people.find(q => q.seat === x.s) || {}).cid || x.s, bot: false, local: x.s === me(), place: i + 1, won: x.s === st.winner, score: x.score } : x.s === me() ? { name, cid, bot: false, local: true, place: i + 1, won: x.s === st.winner, score: x.score } : { name: P(x.s).name, cid: 'bot-' + P(x.s).lead, bot: true, place: i + 1, won: x.s === st.winner, score: x.score }) };
    try { if (G.parent && G.parent !== G) G.parent.postMessage(detail, '*'); } catch (e) { /* no parent */ }
    G.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ---------- online rooms: 2 to 4 people, each on their own screen; bots take the empty seats ----------
  // The room document (GameNet.Room) holds the whole game: d.game is the state, d.seq counts the moves, d.evlog keeps
  // the last moves' events so every screen plays the same beats, and d.people maps each person to a seat. Every move
  // is checked here first, shown at once, then written with room.edit (in order, one at a time). The host's screen
  // moves the bots; if the host goes quiet, the next person's screen takes over. Hiding is on screen only: the room
  // document holds the full state, as in the other shelf games.
  const Net = G.GameNet, adapter = Net && Net.detect();
  const ON = { cid: Net ? Net.clientId(adapter.kind === 'local') : 'me', room: null, doc: null };
  const MAXP = SEATS.length;
  const myName = () => { let n = ''; try { n = ($('onName') && $('onName').value.trim()) || localStorage.getItem('cg:name') || (JSON.parse(localStorage.getItem('arcade:profile') || '{}').name) || ''; } catch (e) { /* blocked */ } return (n || 'Colonist').slice(0, 16); };
  const strip = g => { const o = Object.assign({}, g); o.ev = []; o.lastRefused = null; return o; };
  function netToast(t) { const el = $('onMsg'); if (el) { el.textContent = t; el.hidden = false; } else caption(esc(t)); }
  function showOnline(on) {
    $('tMenu').hidden = !!on; $('online').hidden = !on;
    if (on) { $('onName').value = myName() === 'Colonist' ? '' : myName(); $('onMsg').hidden = true; if (!ON.room) { $('lobby').hidden = true; $('onlineStart').hidden = false; } }
  }
  function enterRoom(room) {
    if (ON.room && ON.room !== room) ON.room.stop();
    ON.room = room; ON.doc = null;
    try { sessionStorage.setItem('cg:room', room.code); sessionStorage.setItem('cg:watch', ON.watch ? '1' : ''); } catch (e) { /* blocked */ }
    room.start(ON.watch ? 1200 : 700); onDoc(room.doc);
  }
  async function createRoom() {
    Snd.unlock(); saveName();
    for (let i = 0; i < 5; i++) {
      const code = Net.newCode(), room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0) return false; Object.assign(d, { code, host: ON.cid, status: 'lobby', game: null, seats: [{ cid: ON.cid, name: myName(), bot: false }] }); });
      if (ok) return enterRoom(room);
      room.stop();
    }
    netToast('Could not reach the server. Try again in a moment.');
  }
  // watching: anyone with the code, before or after the start, full room or not. A watcher reads the room and moves nothing. Their
  // name is written in d.watch once, so the players know, and taken out when they stop
  async function watchRoom(code) {
    Snd.unlock(); saveName();
    code = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return netToast('Type the 5-letter room code.');
    const room = Net.Room(adapter, code, onDoc), doc = await room.refresh();
    if (!doc || doc.status === 'closed') { room.stop(); return netToast(room.offline ? 'Could not reach the server.' : `There's no room with code ${code}.`); }
    if ((doc.people || []).some(p => p.cid === ON.cid && !p.gone) || (doc.status === 'lobby' && doc.seats.some(x => x.cid === ON.cid))) { room.stop(); return joinRoom(code); } // your own game: back to your seat
    ON.watch = true; enterRoom(room);
    sayWatch();
  }
  // a busy room can turn the write down, so it is tried again (onDoc) until the name is there
  function sayWatch() {
    const has = d => (d.watch || []).some(x => x.cid === ON.cid); if (!ON.room || !ON.watch || ON.saying || (ON.room.doc && has(ON.room.doc))) return;
    ON.saying = true; ON.room.edit(d => { if (d.status === 'closed' || has(d) || (d.watch || []).length >= 12) return false; d.watch = (d.watch || []).concat([{ cid: ON.cid, name: myName() }]); }).then(() => 0, () => 0).then(() => setTimeout(() => { ON.saying = false; }, 3000));
  }
  async function stopWatching() {
    const room = ON.room; netStop(); toTitle();
    if (room) await room.edit(d => { if (!(d.watch || []).some(x => x.cid === ON.cid)) return false; d.watch = d.watch.filter(x => x.cid !== ON.cid); });
  }
  async function copyWatch() { const url = location.origin + location.pathname + '?room=' + U.net.code + '&watch=1'; try { await navigator.clipboard.writeText(url); caption('A link to watch is copied. Send it to anyone.'); } catch (e) { modal({ dismiss: 1, html: `<h2>Send this link to watch</h2><p style="word-break:break-all">${esc(url)}</p>`, ok: 'OK' }); } }
  async function joinRoom(code) {
    Snd.unlock(); saveName();
    code = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return netToast('Type the 5-letter room code.');
    const room = Net.Room(adapter, code, onDoc), doc = await room.refresh();
    if (!doc) { room.stop(); return netToast(room.offline ? 'Could not reach the server.' : `There's no room with code ${code}.`); }
    if (doc.status === 'play') {
      if ((doc.people || []).some(p => p.cid === ON.cid && !p.gone)) return enterRoom(room);
      room.stop(); return netToast('That game has already started. Tap Watch to see it.');
    }
    if (!doc.seats.some(x => x.cid === ON.cid)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= MAXP) return false; if (d.seats.some(x => x.cid === ON.cid)) return; d.seats.push({ cid: ON.cid, name: myName(), bot: false }); });
      if (!ok) { room.stop(); return netToast('That room is full or has started. Tap Watch to see it.'); }
    }
    enterRoom(room);
  }
  function saveName() { try { const n = $('onName').value.trim(); if (n) localStorage.setItem('cg:name', n.slice(0, 16)); } catch (e) { /* blocked */ } }
  async function leaveLobby() {
    const room = ON.room; if (!room) return;
    if (ON.watch) { await stopWatching(); return showOnline(true); }
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(x => x.cid !== ON.cid); if (d.host === ON.cid) { if (d.seats.length) d.host = d.seats[0].cid; else d.status = 'closed'; } });
    netStop(); $('lobby').hidden = true; $('onlineStart').hidden = false;
  }
  function netStop() { if (ON.room) ON.room.stop(); ON.room = null; ON.watch = false; ON.doc = null; U.net = null; try { sessionStorage.removeItem('cg:room'); } catch (e) { /* blocked */ } }
  function startOnline() {
    if (!ON.room) return;
    ON.room.edit(d => {
      if (d.status !== 'lobby' || d.host !== ON.cid || !d.seats.length) return false;
      const people = d.seats.slice(0, MAXP).map((x, i) => ({ cid: x.cid, name: x.name, seat: SEATS[i] })), names = {};
      for (const p of people) names[p.seat] = p.name;
      const g = CG.newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0, { humans: people.map(p => p.seat), names });
      Object.assign(d, { status: 'play', open: false, people, game: strip(g), seq: 1, evlog: [] });
    });
  }
  function renderLobby(doc) {
    $('onlineStart').hidden = true; $('lobby').hidden = false; $('lobbyCode').textContent = doc.code;
    const host = doc.host === ON.cid, n = doc.seats.length;
    $('lobbySeats').innerHTML = doc.seats.map(x => `<div class="lseat"><b>👤 ${esc(x.name)}</b><small>${x.cid === doc.host ? 'host' : ''}${x.cid === ON.cid ? (x.cid === doc.host ? ' · ' : '') + 'you' : ''}</small></div>`).join('')
      + Array.from({ length: MAXP - n }, () => '<div class="lseat open"><b>🤖 A bot</b><small>unless someone joins</small></div>').join('');
    if ((doc.watch || []).length) $('lobbySeats').innerHTML += `<p class="small">👁 Came to watch: ${esc(doc.watch.map(x => x.name).join(', '))}</p>`;
    $('startOnline').hidden = !host;
    $('lobbyNote').textContent = ON.watch ? 'You are watching. The game opens here when the host starts it.' : host ? `${n} ${n === 1 ? 'person' : 'people'} here. Share the code; start when everyone is in. Bots take the empty seats.` : 'Waiting for the host to start. Bots take the empty seats.';
  }
  function onDoc(doc) {
    if (!doc || !ON.room || doc.code !== ON.room.code) return;
    ON.doc = doc; if (ON.watch) sayWatch();
    if (doc.status === 'closed') { netStop(); $('lobby').hidden = true; $('onlineStart').hidden = false; return netToast('The room was closed.'); }
    if (doc.status === 'lobby') {
      if (!ON.watch && !doc.seats.some(x => x.cid === ON.cid)) { netStop(); $('lobby').hidden = true; $('onlineStart').hidden = false; return; }
      return renderLobby(doc);
    }
    if (doc.status !== 'play' || !doc.game) return;
    const mine = ON.watch ? { seat: (doc.people[0] || { seat: SEATS[0] }).seat } : (doc.people || []).find(p => p.cid === ON.cid);
    if (!mine || mine.gone) { netStop(); showOnline(true); return netToast(mine ? 'You left that colony: a bot plays your seat.' : 'That colony has already woken.'); }
    if (!U.net || U.net.code !== doc.code || !U.st) {
      // into the game (a fresh start or a rejoin after a refresh)
      U.net = { watch: !!ON.watch, code: doc.code, room: ON.room, seat: mine.seat, seq: doc.seq, q: Promise.resolve(), pending: 0, seen: new Set((doc.evlog || []).map(e => e.nonce)) };
      $('online').hidden = true; $('tMenu').hidden = false;
      start(doc.game, {});
      openSheet();
      if (GS && !ON.watch && !doc.game.over) GS.rememberRoom(doc.code, { label: 'CryoNation online', detail: `round ${doc.game.round} · ${(doc.people || []).filter(p => !p.gone).map(p => p.name).join(', ')}` });
      return;
    }
    const N = U.net;
    if (!N.watch) { const w = doc.watch || [], k = N.wk || []; for (const x of w) if (k.indexOf(x.cid) < 0) caption(`👁 ${esc(x.name)} is watching`); N.wk = w.map(x => x.cid); }
    if (N.pending) return; // a move of ours is on its way: the room's answer brings everything in, in order
    if (doc.seq > N.seq || (doc.evlog || []).some(e => !N.seen.has(e.nonce))) {
      const fresh = (doc.evlog || []).filter(e => !N.seen.has(e.nonce)); // (people choose at the same time, so somebody's move may have landed before one of ours)
      U.st = doc.game; N.seq = doc.seq;
      for (const e of fresh) { N.seen.add(e.nonce); play(e.ev || [], false); }
      if (N.seen.size > 400) N.seen = new Set((doc.evlog || []).map(e => e.nonce));
      if (!busy()) render(); else { U.needRender = true; renderPanel(); } // (who the game waits on is never stale)
      openSheet();
      if (GS && !ON.watch && !doc.game.over && doc.game.round !== N.lastR) { N.lastR = doc.game.round; GS.rememberRoom(doc.code, { label: 'CryoNation online', detail: `round ${doc.game.round}` }); }
    } else if (doc.seq < N.seq) { U.st = doc.game; N.seq = doc.seq; render(); } // a move of ours that never landed
  }
  // a move: checked and shown here at once, then written to the room in order
  function netAct(seat, a, takeover) {
    const N = U.net, st = RAW, mv = g => { const x = g && CG.stepFor(g, seat); return x ? `${g.round}.${x.k}.${x.pass || x.id || ''}` : null; }, at = mv(st); if (!N || N.watch || !at) return false; // which choice this move answers
    const n = CG.apply(st, seat, a);
    if (n.lastRefused) { if (seat === me()) { caption('✕ ' + esc(n.lastRefused.why), 'bad'); Snd.play('bad'); } else console.error('bot refused', seat, a, n.lastRefused); return false; }
    const base = N.seq, nonce = ON.cid + ':' + Math.random().toString(36).slice(2, 8);
    U.st = n; N.seq = base + 1; N.seen.add(nonce);
    if (seat === me()) Snd.play('pick');
    play(n.ev, seat === me()); render();
    N.pending++;
    N.q = N.q.then(() => N.room.edit(d => {
      if (d.status !== 'play' || !d.game) return false;
      // others may have moved meanwhile (everybody chooses at once): the move is made on the room's own game, if it still answers the same choice
      if (mv(d.game) !== at) return false; const res = CG.apply(d.game, seat, a); if (res.lastRefused) return false;
      d.game = strip(res); d.seq = (d.seq || 0) + 1;
      d.evlog = (d.evlog || []).concat([{ n: d.seq, nonce, s: seat, ev: res.ev }]).slice(-60);
      if (takeover) d.host = ON.cid;
    })).then(ok => { N.pending--; if (N.pending || U.net !== N || !N.room.doc) return; if (!ok) { U.st = N.room.doc.game; N.seq = N.room.doc.seq; render(); } onDoc(N.room.doc); }, () => { N.pending--; });
    return true;
  }
  // the bots' moves: the host's screen makes them (if the host goes quiet, the next person's screen takes over);
  // a modal or the beats on this screen hold them back a little, never for long
  function netTick() {
    const N = U.net, st = RAW, doc = N && N.room.doc; if (!doc) return;
    if (st.over) { if (!busy()) endGame(); return; }
    if (N.watch) return; // a watcher never moves the bots
    const w = st.step && st.step.who; if (!w || CG.isHuman(st, w) || N.pending) { N.botAt = 0; return; }
    let drive = doc.host === ON.cid, takeover = false;
    if (!drive) {
      const others = (doc.people || []).filter(p => !p.gone && p.cid !== doc.host), i = others.findIndex(p => p.cid === ON.cid);
      if (i >= 0 && Date.now() - (doc.at || 0) > 8000 * (i + 1)) drive = takeover = true;
    }
    if (!drive) return;
    const t = now();
    if (!N.botAt) { N.botAt = t + 0.45 / pace(); N.botWait = t + 3; return; }
    if (t < N.botAt || (busy() && t < N.botWait)) return;
    N.botAt = 0;
    netAct(w, CG.botAction(st, w), takeover);
  }
  // a person leaves for good (or the others give a long-quiet person's seat away): a bot takes the seat
  function netToBot(seat) {
    const N = U.net; if (!N || N.watch) return Promise.resolve(false);
    N.pending++;
    const p = N.q = N.q.then(() => N.room.edit(d => {
      if (d.status !== 'play' || !d.game || !CG.isHuman(d.game, seat)) return false;
      const g = JSON.parse(JSON.stringify(d.game)); g.ev = [];
      CG.toBot(g, seat);
      const nonce = ON.cid + ':' + Math.random().toString(36).slice(2, 8);
      d.seq = (d.seq || 0) + 1; d.evlog = (d.evlog || []).concat([{ n: d.seq, nonce, s: seat, ev: g.ev }]).slice(-60); d.game = strip(g);
      const pp = d.people.find(x => x.seat === seat); if (pp) pp.gone = 1;
      if (d.host === (pp && pp.cid)) { const h = d.people.find(x => !x.gone); if (h) d.host = h.cid; }
    })).then(ok => { N.pending--; return ok; }, () => { N.pending--; return false; });
    return p;
  }
  function leaveConfirm() {
    modal({ dismiss: 1, html: '<h2>Leave this colony for good?</h2><p>A bot takes your seat and the others play on. You can\'t come back to it.</p>', btns: [{ id: 'no', t: 'Stay' }, { id: 'yes', t: 'Leave', go: 1 }], on: { yes: () => leaveGame() } });
  }
  async function leaveGame() {
    const N = U.net; if (!N) return;
    const code = N.code; await netToBot(N.seat);
    if (GS) GS.forgetRoom(code);
    netStop(); toTitle();
  }
  U.leaveGame = leaveGame;
  // a screen that is not in front gets few frames: the bots' moves and the room keep going on a timer as well
  setInterval(() => { try { if (U.net && U.st && !U.ended) netTick(); } catch (e) { console.error(e); } }, 400);
  // leave the screen but keep the seat: come back from Continue (or the room code)
  function netAway(done) { const code = U.net && U.net.code; netStop(); if (done && GS && code) GS.forgetRoom(code); toTitle(); }
  if (Net && $('tOnline')) {
    $('tOnline').onclick = () => { Snd.unlock(); showOnline(true); };
    $('onBack').onclick = () => { if (ON.room && ON.doc && ON.doc.status === 'lobby') leaveLobby(); else netStop(); showOnline(false); };
    $('createRoom').onclick = createRoom;
    $('joinRoom').onclick = () => joinRoom($('joinCode').value);
    $('watchRoom').onclick = () => watchRoom($('joinCode').value);
    $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('joinRoom').click(); });
    $('leaveRoom').onclick = leaveLobby;
    $('startOnline').onclick = startOnline;
    $('copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + ON.room.code + '&join=1'; try { await navigator.clipboard.writeText(url); netToast('Invite link copied.'); } catch (e) { netToast(url); } };
    $('netLabel').textContent = adapter.kind === 'local' ? 'Rooms here work between tabs of this browser only (online rooms are not set up on this copy).' : '';
    // a refresh mid-game, or a link with a room code: back into the room
    let back = null, bw = false; try { back = sessionStorage.getItem('cg:room'); bw = sessionStorage.getItem('cg:watch') === '1'; } catch (e) { /* blocked */ }
    const qr = qs.get('room');
    if (back) setTimeout(() => { showOnline(true); (bw ? watchRoom : joinRoom)(back); }, 0);
    else if (qr) { showOnline(true); $('joinCode').value = qr.toUpperCase(); if (qs.get('watch') === '1') setTimeout(() => watchRoom(qr), 0); }
  }

  // ---------- each frame ----------
  let lastT = 0, potT = 0;
  function loop(ts) {
    const dt = Math.min(0.1, (ts - (lastT || ts)) / 1000); lastT = ts;
    try {
      if (U.st) {
        tickBeats(); tickBots();
        if (ts - potT > 60) { potT = ts; tickPot(); }
        if (U.map && MV.sw) { U.crowd.step(dt, U.speed); CM.frame(mg, MV, { time: ts / 1000, depth: Math.min(6, U.st.hole * 2), glassed: {}, moods: {}, aether: SEATS.reduce((a, s) => a + CG.gridAeth(U.st, s), 0) / 2, terra: 0, frozen: {}, lit: Object.fromEntries(Object.keys(U.out).map(m => [CG.mdef(m).site, 1])), hint: [], sel: null, obTarget: null, buildings: [], crowd: U.crowd, fx: [], laser: 0, flash: 0 }); }
      }
    } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  }
  // the float layer over the grid
  const gfx = document.createElement('div'); gfx.id = 'gfx'; gfx.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:20'; $('gridWrap').appendChild(gfx);
  fitZoom(); addEventListener('resize', () => { fitZoom(); if (U.st) { if (U.map) mapResize(); render(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  requestAnimationFrame(loop);
  if (qs.get('resume') === '1' && GS) { const sv = GS.loadLocal(); if (sv) resume(sv); }
})(window);
