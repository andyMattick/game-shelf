/* Chicken Math: the chores, as short mini games over the lot.
 *   Collecting the eggs: the night's eggs wait in a coop's nest boxes. Tap each pile of eggs into the basket (fertile
 *   ones, with a red dot, go to the hatching tray). A hen may sit on a pile: tap her to shoo her. Eggs left too long
 *   wobble, then crack. About 10 to 20 seconds. Skip takes the one-tap option (1 egg in 10 cracks).
 *   Cleaning out a coop: four quick jobs, about 15 to 25 seconds: sweep out the old bedding (drag across it, or tap
 *   each clump), scrub the roosts (rub the grime), wash the waterer (tap it), lay fresh straw (tap each bare patch).
 *   Each job has a few seconds; what you finish sets the score, and the score the coop's new level (a perfect job:
 *   Spotless, and no dirt tonight). Skip pays the crew for a Clean (4).
 * Each game: big targets (44px and up), works by tap and mouse, a first-time hint, its own sounds, a score card. The
 * game only reads the state; what you did is sent as one action when it ends (CM_UI.act), like any other tap. */
var Chores = (function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } } };
  const UI = () => window.CM_UI;
  const st = () => UI().S.st;
  const me = () => st().farms[0];
  const snd = (k, x) => { if (window.CMSound) window.CMSound.play(k, x); };
  const now = () => (window.performance ? performance.now() : Date.now());
  // egg timing: the first egg starts to wobble at CRACK_AT ms (a little later for a big haul), another every
  // WOBBLE_EVERY ms; a wobbling egg cracks after WOBBLE_FOR ms unless you tap it first
  const CRACK_AT = 8000, PER_PILE = 300, WOBBLE_EVERY = 2200, WOBBLE_FOR = 1700;
  let G = null;

  function root() {
    let el = $('minigame');
    if (!el) {
      el = document.createElement('div'); el.id = 'minigame'; el.hidden = true; document.body.appendChild(el);
      el.addEventListener('click', onClick);
      for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) el.addEventListener(k, onPointer, { passive: false });
    }
    return el;
  }
  function stop() { if (G && G.timer) clearInterval(G.timer); }
  // (a close by the ✕ in the head is a deliberate tap, away from where the job was played: no wait after it)
  function close(byHead) { stop(); G = null; if (UI()) UI().U.hold = byHead === true ? 0 : now() + 500; const el = root(); el.hidden = true; el.innerHTML = ''; el.className = ''; if (UI() && UI().S) UI().render(); }
  const open = () => !!G;

  // ---------- collecting the eggs ----------
  function eggSvg(col, size) {
    const c = (CM.EGG_COL[col] || CM.EGG_COL.brown).c, sp = col === 'choc' ? '<circle cx="9" cy="10" r="1.2" fill="#3e2416"/><circle cx="14" cy="15" r="1" fill="#3e2416"/><circle cx="8" cy="17" r=".9" fill="#3e2416"/>' : '';
    return `<svg viewBox="0 0 24 30" width="${size * 0.8}" height="${size}" aria-hidden="true"><ellipse cx="12" cy="16" rx="10" ry="13" fill="${c}" stroke="#8a6a42" stroke-width="1"/><ellipse cx="8.5" cy="10" rx="3" ry="4.5" fill="#fff" opacity=".45"/>${sp}</svg>`;
  }
  function eggs(k) {
    const F = me(), n = CM.nestN(F, k); if (!n) return;
    if (UI().closeSheet) UI().closeSheet();
    const piles = CM.nestPiles(F, k), recs = [];
    for (const p of piles) { let r = recs.find(x => x.ri === p.ri); if (!r) recs.push(r = { ri: p.ri, nm: p.nm, id: p.id, piles: [] }); r.piles.push(p); }
    // a hen sits on the biggest pile of the first hen who has two piles (or the first pile): shoo her off
    const sitter = (recs.find(r => r.piles.length > 1) || recs[0]);
    G = { kind: 'eggs', k, n, piles, recs, got: [], cracked: [], wob: {}, under: piles.length >= 3 ? sitter.piles[0].i : null, sitter: sitter.id, sitterNm: sitter.nm,
      phase: LS.get('cm.hint.eggs', false) ? 'play' : 'intro', t0: 0, nextWob: 0, result: null };
    const el = root(); el.hidden = false; el.className = 'eggs';
    if (G.phase === 'play') startEggs(); else drawEggs();
  }
  function startEggs() {
    G.phase = 'play'; G.t0 = now(); LS.set('cm.hint.eggs', true);
    G.crackAt = CRACK_AT + Math.max(0, G.piles.length - 8) * PER_PILE; G.nextWob = G.crackAt;
    G.timer = setInterval(tickEggs, 100);
    drawEggs();
  }
  const left = () => G.piles.filter(p => G.got.indexOf(p.i) < 0 && G.cracked.indexOf(p.i) < 0);
  function tickEggs() {
    if (!G || G.kind !== 'eggs' || G.phase !== 'play') return;
    const t = now() - G.t0;
    let changed = false;
    // wobbling eggs crack
    for (const i in G.wob) if (t - G.wob[i] >= WOBBLE_FOR) { delete G.wob[i]; G.cracked.push(+i); snd('crack'); changed = true; }
    // a new egg starts to wobble (never the one under the hen)
    if (t >= G.nextWob) {
      G.nextWob += WOBBLE_EVERY;
      const cand = left().filter(p => G.wob[p.i] == null && p.i !== G.under);
      if (cand.length) { const p = cand[Math.floor(Math.random() * cand.length)]; G.wob[p.i] = t; changed = true; }
    }
    const bar = document.querySelector('#minigame .mgbar i');
    if (bar) bar.style.width = Math.max(0, 100 - 100 * t / (G.crackAt + 6000)) + '%';
    if (!left().length) return finishEggs();
    if (changed) drawEggs();
  }
  function pileBtn(p) {
    const st2 = G.got.indexOf(p.i) >= 0 ? 'got' : G.cracked.indexOf(p.i) >= 0 ? 'cracked' : G.wob[p.i] != null ? 'wobble' : '';
    if (p.i === G.under) return `<button class="hen" data-a="shoo" type="button" aria-label="${esc(G.sitterNm)} is sitting on her eggs: tap to shoo her off">${henPic()}<small>Shoo!</small></button>`;
    const fert = p.fert ? '<i class="fm" aria-hidden="true"></i>' : '';
    return `<button class="egg ${st2}${p.fert ? ' fert' : ''}" data-a="egg" data-i="${p.i}" type="button" ${st2 === 'got' || st2 === 'cracked' ? 'disabled' : ''} aria-label="${p.n} ${p.fert ? 'fertile ' : ''}egg${p.n > 1 ? 's' : ''} from ${esc(p.nm)}${st2 === 'cracked' ? ', cracked' : st2 === 'got' ? ', collected' : ''}">${st2 === 'cracked' ? crackedSvg() : eggSvg(p.col, 34)}${fert}${p.n > 1 ? `<b>×${p.n}</b>` : ''}</button>`;
  }
  function henPic() { const b = me().birds.find(x => x.id === G.sitter); return b ? Draw.portrait(b, 40) : `<svg viewBox="-20 -34 40 38" width="40" height="38">${Draw.hen(0, 0, 1)}</svg>`; }
  function crackedSvg() { return '<svg viewBox="0 0 24 30" width="27" height="34" aria-hidden="true"><path d="M2 18 q10 14 20 0 l-3 -3 l-3 3 l-4 -4 l-4 4 l-3 -3 z" fill="#efe2c8" stroke="#8a6a42"/><ellipse cx="12" cy="24" rx="7" ry="3" fill="#f4c430" opacity=".8"/></svg>'; }
  function trays() {
    let basket = 0, tray = 0;
    for (const i of G.got) { const p = G.piles[i]; if (p.fert) tray += p.n; else basket += p.n; }
    return `<div class="trays"><span>🧺 Basket <b>${basket}</b></span><span>🪺 Hatching tray <b>${tray}</b></span><span>💥 Cracked <b>${G.cracked.reduce((s, i) => s + G.piles[i].n, 0)}</b></span></div>`;
  }
  function drawEggs() {
    const el = root(), F = me(), name = CM.homeName(F, G.k), crack = CM.crackPreview(F, G.n, CM.COLLECT.all);
    const skip = `<button class="btn small" data-a="mgSkip" type="button">Collect all at once: ${crack ? `${crack} crack` : 'none crack'}</button>`;
    const anyFert = G.piles.some(p => p.fert);
    let h = `<div class="mgcard${G.drawn ? '' : ' rise'}" role="dialog" aria-label="Collect the eggs"><div class="mghead"><h2>🥚 ${esc(name.charAt(0).toUpperCase() + name.slice(1))}'s nest boxes</h2><button class="iconbtn" data-a="mgClose" type="button" aria-label="Close">✕</button></div>`;
    if (G.phase === 'intro') {
      h += `<div class="mghint"><p><b>${G.n} eggs</b> are waiting from last night. <b>Tap each egg</b> to put it in the basket.</p><ul>
        ${anyFert ? '<li>Eggs with a <i class="fm inline"></i> red dot are fertile: they go to the hatching tray, for a broody hen or the incubator.</li>' : ''}
        ${G.under != null ? `<li>${esc(G.sitterNm)} likes to sit on her eggs: <b>tap her to shoo her off</b>.</li>` : ''}
        <li>Be quick: after a few seconds an egg starts to wobble, and cracks if you leave it.</li>
        <li>No time? Collect all in one tap: about 1 egg in ${CM.COLLECT.all} cracks (here, ${crack}). Or hire an egg collector (1 in ${CM.COLLECT.helper}).</li></ul></div>
        <div class="row"><button class="btn go" data-a="mgStart" type="button">Start collecting</button>${skip}</div>`;
    } else if (G.phase === 'play') {
      h += `<div class="mgbar" aria-hidden="true"><i></i></div>${anyFert ? '<p class="dotkey"><i class="fm inline"></i> Red dot: a fertile egg. It goes to the hatching tray.</p>' : ''}<div class="nests">${G.recs.map(r => `<div class="nestbox"><small>${esc(r.nm)}</small><div class="straw">${r.piles.map(pileBtn).join('')}</div></div>`).join('')}</div>${trays()}<div class="row">${skip}</div>`;
    } else h += G.result;
    h += '</div>';
    const old = el.querySelector('.mgcard'), top = old ? old.scrollTop : 0;
    el.innerHTML = h; G.drawn = true;
    const card = el.querySelector('.mgcard'); if (card && top) card.scrollTop = top;   // a tap never jumps the view
  }
  function finishEggs() {
    stop(); G.phase = 'done'; G.doneAt = now();
    const F0 = me(), fert0 = CM.fertN(F0), ok = UI().act({ t: 'collect', k: G.k, how: 'game', lost: G.cracked.slice().sort((a, b) => a - b) }, true);
    const e = ok ? st().ev.slice().reverse().find(x => x.k === 'collect' && x.f === 0) : null;
    const got = e ? e.got : 0, n = e ? e.n : G.n, cr = e ? e.cracked : 0, tray = CM.fertN(me()) - fert0, secs = ((now() - G.t0) / 1000).toFixed(1);
    if (!cr) snd('sparkle'); else snd('eggpick');
    G.result = scoreCard(`Collected ${got} of ${n} eggs${cr ? ` · ${cr} cracked` : ''}`, [cr ? `${G.cracked.length} pile${G.cracked.length > 1 ? 's' : ''} cracked: tap a wobbling egg before it goes.` : `Every egg, in ${secs} s. ⭐`, tray ? `${tray} fertile egg${tray > 1 ? 's' : ''} in the hatching tray.` : '', `Collect all would have lost ${CM.crackPreview(F0, n, CM.COLLECT.all)}.`]);
    drawEggs();
  }
  function skipEggs() {
    stop();
    const F0 = me(), fert0 = CM.fertN(F0), ok = UI().act({ t: 'collect', k: G.k, how: 'all' }, true);
    const e = ok ? st().ev.slice().reverse().find(x => x.k === 'collect' && x.f === 0) : null;
    G.phase = 'done'; G.t0 = G.t0 || now();
    if (e && e.cracked) snd('crack'); snd('eggpick');
    G.result = scoreCard(`Collected ${e ? e.got : 0} of ${e ? e.n : G.n} eggs${e && e.cracked ? ` · ${e.cracked} cracked` : ''}`, ['All at once: about 1 egg in ' + CM.COLLECT.all + ' cracks in the rush.', CM.fertN(me()) > fert0 ? `${CM.fertN(me()) - fert0} fertile eggs in the hatching tray.` : '']);
    drawEggs();
  }
  function scoreCard(head, lines) {
    const next = CM.nestKeys(me())[0];
    return `<div class="scorecard"><h3>${esc(head)}</h3>${lines.filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}</div>
      <div class="row">${next ? `<button class="btn" data-a="mgNext" data-k="${esc(next)}" type="button">Next: ${esc(CM.homeName(me(), next))} (${CM.nestN(me(), next)})</button>` : ''}<button class="btn go" data-a="mgClose" type="button">Done</button></div>`;
  }
  function tapEgg(i) {
    if (!G || G.phase !== 'play' || i === G.under || G.got.indexOf(i) >= 0 || G.cracked.indexOf(i) >= 0) return;
    G.got.push(i); delete G.wob[i]; snd('eggpick');
    if (!left().length) return finishEggs();
    drawEggs();
  }
  function shoo() { if (!G || G.phase !== 'play') return; G.under = null; snd('cluck'); drawEggs(); }

  // ---------- cleaning out a coop ----------
  // each job: how long it has (ms) and what to do
  const JOBS = [
    { key: 'sweep', n: 'Sweep', icon: '🧹', ms: 8000, d: 'Drag across the old bedding to sweep it out (or tap each clump).' },
    { key: 'scrub', n: 'Scrub', icon: '🧽', ms: 8000, d: 'Rub the grime off the roost: drag back and forth over each brown spot.' },
    { key: 'wash', n: 'Wash', icon: '💧', ms: 6000, d: 'Tap the waterer to scrub and rinse it.' },
    { key: 'straw', n: 'Straw', icon: '🌾', ms: 7000, d: 'Tap each bare patch to lay fresh straw.' }];
  const CLUMPS = 9, SPOTS = 4, RUBS = 8, WASH = 5, PATCHES = 6;   // a rub: the brush passing onto a spot (8 rubs: 4 strokes back and forth)
  function clean(k) {
    const F = me(); if (!F.lot[k] || F.lot[k].k !== 'coop') return;
    if (UI().closeSheet) UI().closeSheet();
    stop();
    // the old bedding lies in three rows across the floor
    const clumps = []; for (let i = 0; i < CLUMPS; i++) clumps.push({ x: 16 + (i % 3) * 32 + Math.round(Math.random() * 8 - 4), y: [24, 50, 76][Math.floor(i / 3)], on: true });
    G = { kind: 'clean', k, phase: 'intro', step: 0, frac: [0, 0, 0, 0], clumps, grime: Array(SPOTS).fill(RUBS), washed: 0, straw: Array(PATCHES).fill(false), was: CM.cleanOf(F, k).lvl, result: null, drag: false, last: null };
    const el = root(); el.hidden = false; el.className = 'clean';
    drawClean();
  }
  function startClean() { G.phase = 'play'; LS.set('cm.hint.clean', true); startJob(0); }
  function startJob(i) {
    G.step = i; G.jobT0 = null; G.shown = now(); G.drag = false; G.last = null; if (G.timer) clearInterval(G.timer);   // a new job: lift and start again
    // its clock waits for the first touch (touched), so there is time to read what the job is
    G.timer = setInterval(() => {
      if (!G || G.kind !== 'clean' || G.phase !== 'play' || G.jobT0 == null) return;
      const t = now() - G.jobT0, bar = document.querySelector('#minigame .mgbar i');
      if (bar) bar.style.width = Math.max(0, 100 - 100 * t / JOBS[G.step].ms) + '%';
      if (t >= JOBS[G.step].ms) nextJob();
    }, 100);
    drawClean();
  }
  function jobFrac(i) {
    if (i === 0) return G.clumps.filter(c => !c.on).length / CLUMPS;
    if (i === 1) return G.grime.reduce((s, g) => s + (RUBS - g), 0) / (RUBS * SPOTS);
    if (i === 2) return Math.min(1, G.washed / WASH);
    return G.straw.filter(Boolean).length / PATCHES;
  }
  function touched() { if (G && G.jobT0 == null) { G.jobT0 = now(); const w = document.querySelector('#minigame .mgwait'); if (w) w.textContent = 'Go!'; } }
  function nextJob() {
    G.frac[G.step] = jobFrac(G.step);
    if (G.step < JOBS.length - 1) startJob(G.step + 1); else finishClean();
  }
  // a job finished early moves straight on (after a beat, so you see it done)
  function progress() {
    if (jobFrac(G.step) >= 1 && !G.moving) { G.moving = true; const s = G.step; setTimeout(() => { if (G && G.kind === 'clean' && G.phase === 'play' && G.step === s) { G.moving = false; nextJob(); } }, 120); }
    drawClean();
  }
  function finishClean(keep) {
    stop(); G.phase = 'done'; G.doneAt = now(); G.pending = false;
    const score = Math.round(G.frac.reduce((s, x) => s + x, 0) / JOBS.length * 100) / 100, L = me().lot[G.k].L;
    const a = { t: 'clean', k: G.k, how: 'self', score }, ticks = JOBS.map((j, i) => `${j.icon} ${j.n} ${Math.round(G.frac[i] * 100)}%`).join(' · ');
    // A coop is cleaned once a season (the engine's rule). So a job that would not reach Clean is not sent yet: the
    // card says where it would leave the coop (worked out on a copy), and you try again, pay the crew or keep it.
    if (!keep && !CM.check(st(), 0, a)) {
      let w = null; try { w = CM.cleanOf(CM.apply(st(), 0, a).farms[0], G.k); } catch (e) { w = null; }
      if (w && !w.clean) {
        G.pending = true; G.result = cleanCard(`Not clean yet: this job would leave coop ${L} ${w.word} (${w.lvl} of 5)`, [ticks, 'Nothing is used up yet: a coop is cleaned once a season. Try again, pay the crew, or keep this.'], `Keep it: ${w.word} (${w.lvl})`);
        return drawClean();
      }
    }
    const why = CM.check(st(), 0, a), ok = !why && UI().act(a, true), c = CM.cleanOf(me(), G.k);
    if (ok && score >= 1) snd('sparkle'); else if (ok) snd('splash');
    G.result = ok ? cleanCard(`Coop ${L}: ${c.word} (${c.lvl} of 5)`, [ticks,
      score >= 1 ? 'A perfect job: it sparkles, so it gets no dirtier tonight. ✨' : c.lvl > G.was ? `Up from ${G.was}. Finish every job in time for Spotless (5).` : `No cleaner than before (${G.was}). Finish more of each job for a better score.`,
      c.clean ? 'A clean coop lays a little more, its birds sit a heart higher, and fewer fall ill.' : 'Not Clean yet (4 or 5). It is cleaned for this season.',
      c.due || c.overdue ? `It needs Fine (${CM.CLEAN.keep}) or better to count as this year's clean-out.` : 'This year\'s clean-out is done.'])
      : cleanCard('Not cleaned', [why || 'It is not your turn.']);
    drawClean();
  }
  function skipClean() {
    stop();
    const a = { t: 'clean', k: G.k, how: 'crew' }, why = CM.check(st(), 0, a), ok = !why && UI().act(a, true), c = CM.cleanOf(me(), G.k), L = me().lot[G.k].L;
    if (ok) snd('splash');
    G.phase = 'done'; G.doneAt = now();
    G.result = ok ? cleanCard(`The crew cleaned coop ${L}: ${c.word} (${c.lvl} of 5)`, [`$${CM.CLEAN.fee}, paid now. This year's clean-out is done.`, 'By hand it costs nothing, and a perfect job makes it Spotless.'])
      : cleanCard('The crew didn\'t come', [why]);
    drawClean();
  }
  function cleanCard(head, lines, again) {
    const crew = CM.check(st(), 0, { t: 'clean', k: G.k, how: 'crew' });
    return `<div class="scorecard${again ? ' poor' : ''}"><h3>${esc(head)}</h3>${lines.filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}</div><div class="row">${again ? `<button class="btn go" data-a="mgAgain" type="button">🧹 Try again (free)</button><button class="btn" data-a="mgSkip" type="button"${crew ? ' disabled' : ''}>Pay the crew: $${CM.CLEAN.fee} for Clean (4)</button>` : ''}${again ? `<button class="btn" data-a="mgKeep" type="button">${esc(again)}</button>` : '<button class="btn go" data-a="mgClose" type="button">Done</button>'}</div>`;
  }
  function waterer() {
    const w = G.washed / WASH;
    return `<svg viewBox="0 0 60 70" width="84" height="98" aria-hidden="true"><circle cx="30" cy="12" r="6" fill="#9fb3bf" stroke="#6b7c88" stroke-width="2"/><path d="M14 18 h32 l4 34 h-40 z" fill="#cfd8dd" stroke="#6b7c88" stroke-width="2"/>`
      + `<path d="M14 18 h32 l4 34 h-40 z" fill="#8a6a3a" opacity="${(0.65 * (1 - w)).toFixed(2)}"/><rect x="8" y="52" width="44" height="10" rx="4" fill="#9fb3bf" stroke="#6b7c88" stroke-width="2"/><rect x="11" y="54" width="${(38 * w).toFixed(1)}" height="6" rx="2" fill="#5aa6d0"/></svg>`;
  }
  function jobHtml() {
    const j = JOBS[G.step];
    let z = '';
    if (j.key === 'sweep') z = `<div class="mgzone floor" data-zone="sweep">${G.clumps.map((c, i) => c.on ? `<span class="clump" data-spot="${i}" style="left:${c.x}%;top:${c.y}%"></span>` : '').join('')}<span class="zlabel">${G.clumps.filter(c => c.on).length} clumps left</span></div>`;
    else if (j.key === 'scrub') z = `<div class="mgzone wall" data-zone="scrub"><div class="roost">${G.grime.map((g, i) => `<span class="grime" data-spot="${i}" style="opacity:${(0.15 + 0.85 * g / RUBS).toFixed(2)}${g ? '' : ';visibility:hidden'}"></span>`).join('')}</div><span class="zlabel">${G.grime.filter(g => g > 0).length} grimy spots left</span></div>`;
    else if (j.key === 'wash') z = `<div class="washwrap">${G.washed < WASH ? `<button class="waterer" data-a="wash" type="button" aria-label="Scrub and rinse the waterer">${waterer()}<b>${WASH - G.washed} more</b></button>` : '<p class="jobdone">💧 Clean water.</p>'}</div>`;
    else z = `<div class="mgzone floor strawzone" data-zone="straw">${G.straw.map((on, i) => on ? `<span class="patch laid" data-spot="${i}"></span>` : `<button class="patch" data-a="straw" data-spot="${i}" type="button" aria-label="Lay straw here"></button>`).join('')}</div>`;
    return `<div class="jobs">${JOBS.map((x, i) => `<span class="${i === G.step ? 'on' : i < G.step ? 'done' : ''}">${i < G.step ? (G.frac[i] >= 1 ? '✓' : Math.round(G.frac[i] * 100) + '%') : x.icon} ${x.n}</span>`).join('')}</div>`
      + `<div class="mgbar" aria-hidden="true"><i style="width:${G.jobT0 == null ? 100 : Math.max(0, 100 - 100 * (now() - G.jobT0) / j.ms)}%"></i></div>`
      + `<div class="job" data-step="${j.key}"><p class="jobd"><b>${j.icon} ${j.n}:</b> ${esc(j.d)} <span class="mgwait">${G.jobT0 == null ? `The clock (${j.ms / 1000} seconds) starts when you touch.` : ''}</span></p>${z}</div>`;
  }
  function drawClean() {
    const el = root(), F = me(), L = (F.lot[G.k] || {}).L, c = CM.cleanOf(F, G.k), why = CM.check(st(), 0, { t: 'clean', k: G.k, how: 'crew' });
    const skip = `<button class="btn small" data-a="mgSkip" type="button"${why ? ' disabled' : ''}>Pay the crew instead: $${CM.CLEAN.fee} for Clean (4)</button>`;
    let h = `<div class="mgcard${G.drawn ? '' : ' rise'}" role="dialog" aria-label="Clean out the coop"><div class="mghead"><h2>🧹 Clean out coop ${esc(L)}</h2><button class="iconbtn" data-a="mgClose" type="button" aria-label="Close">✕</button></div>`;
    if (G.phase === 'intro') {
      h += `<div class="mghint"><p>Coop ${esc(L)} is <b>${esc(c.word.toLowerCase())} (${c.lvl} of 5)</b>. Four quick jobs, a few seconds each:</p><ul>`
        + '<li>🧹 <b>Sweep</b> out the old bedding: drag across it.</li><li>🧽 <b>Scrub</b> the roost: rub each brown spot.</li><li>💧 <b>Wash</b> the waterer: tap it.</li><li>🌾 Lay fresh <b>straw</b>: tap each bare patch.</li></ul>'
        + '<p>Do them all in time and it is <b>Spotless (5)</b>. Clean coops (4 or 5) lay a little more, keep hearts up and fall ill less.</p></div>'
        + `<div class="row"><button class="btn go" data-a="mgStart" type="button">Start cleaning</button>${skip}</div>`;
    } else if (G.phase === 'play') h += jobHtml() + `<div class="row">${skip}</div>`;
    else h += G.result;
    h += '</div>';
    const old = el.querySelector('.mgcard'), top = old ? old.scrollTop : 0;
    el.innerHTML = h; G.drawn = true;
    const card = el.querySelector('.mgcard'); if (card && top) card.scrollTop = top;
  }
  function layStraw(i) { if (!G || G.phase !== 'play' || JOBS[G.step].key !== 'straw' || G.straw[i] !== false || now() - G.shown < 350) return; touched(); G.straw[i] = true; snd('sweep'); progress(); }
  // a touch, or a drag passing over a spot of the current job
  function workAt(x, y) {
    if (!G || G.kind !== 'clean' || G.phase !== 'play') return;
    const el = document.elementFromPoint(x, y), sp = el && el.closest && el.closest('#minigame [data-spot]'); if (!sp) { G.last = null; return; }
    const i = +sp.dataset.spot, key = JOBS[G.step].key;
    if (now() - G.shown < 350) return;   // a beat between jobs, so one stroke doesn't run into the next job
    touched();
    if (key === 'sweep' && G.clumps[i] && G.clumps[i].on) { G.clumps[i].on = false; snd('sweep'); progress(); }
    else if (key === 'scrub' && G.grime[i] > 0) {
      if (G.last && G.last.i === i) return;   // still on the same spot: a rub counts as the brush comes onto it
      G.grime[i]--; G.last = { i }; snd('sweep');
      if (!G.grime[i]) progress(); else { sp.style.opacity = (0.15 + 0.85 * G.grime[i] / RUBS).toFixed(2); const lb = document.querySelector('#minigame .zlabel'); if (lb) lb.textContent = `${G.grime.filter(g => g > 0).length} grimy spots left`; }
    }
  }
  function onPointer(e) {
    if (!G || G.kind !== 'clean' || G.phase !== 'play') return;
    if (e.type === 'pointerdown') {
      if (!e.target.closest('.mgzone')) return;
      if (e.target.closest('[data-a="straw"]')) return;   // a straw tap is a click
      G.drag = true; G.last = null; workAt(e.clientX, e.clientY);
    } else if (e.type === 'pointermove') { if (G.drag) workAt(e.clientX, e.clientY); }
    else { G.drag = false; G.last = null; }
  }
  function wash() { if (!G || G.phase !== 'play' || JOBS[G.step].key !== 'wash' || G.washed >= WASH || now() - G.shown < 350) return; touched(); G.washed++; snd('splash'); progress(); }

  function onClick(e) {
    const t = e.target.closest('[data-a]'); if (!t || t.disabled || !G) return;
    e.stopPropagation();
    if (G.phase === 'done' && G.doneAt && now() - G.doneAt < 1200 && !t.closest('.mghead')) return;   // a tap meant for the game, landing on the result that took its place
    switch (t.dataset.a) {
      case 'egg': tapEgg(+t.dataset.i); break;
      case 'shoo': shoo(); break;
      case 'mgStart': if (G.kind === 'eggs') startEggs(); else startClean(); break;
      case 'mgSkip': if (G.kind === 'eggs') skipEggs(); else skipClean(); break;
      case 'wash': wash(); break;
      case 'straw': layStraw(+t.dataset.spot); break;
      case 'mgKeep': if (G.kind === 'clean' && G.pending) finishClean(true); break;
      case 'mgAgain': { const k = G.k; stop(); G = null; clean(k); break; }
      case 'mgNext': { const k = t.dataset.k; stop(); G = null; eggs(k); break; }
      case 'mgClose': close(!!t.closest('.mghead')); break;   // mid-game: nothing is collected, the eggs still wait
    }
  }
  return { eggs, clean, close, open };
})();
