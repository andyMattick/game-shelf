/* Chicken Math: the chores, as short mini games over the lot.
 *   Collecting the eggs: the night's eggs wait in a coop's nest boxes. Tap each pile of eggs into the basket (fertile
 *   ones, with a red dot, go to the hatching tray). A hen may sit on a pile: tap her to shoo her. Eggs left too long
 *   wobble, then crack. About 10 to 20 seconds. Skip takes the one-tap option (1 egg in 10 cracks).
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
    }
    return el;
  }
  function stop() { if (G && G.timer) clearInterval(G.timer); }
  function close() { stop(); G = null; const el = root(); el.hidden = true; el.innerHTML = ''; el.className = ''; if (UI() && UI().S) UI().render(); }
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
      h += `<div class="mgbar" aria-hidden="true"><i></i></div><div class="nests">${G.recs.map(r => `<div class="nestbox"><small>${esc(r.nm)}</small><div class="straw">${r.piles.map(pileBtn).join('')}</div></div>`).join('')}</div>${trays()}<div class="row">${skip}</div>`;
    } else h += G.result;
    h += '</div>';
    const old = el.querySelector('.mgcard'), top = old ? old.scrollTop : 0;
    el.innerHTML = h; G.drawn = true;
    const card = el.querySelector('.mgcard'); if (card && top) card.scrollTop = top;   // a tap never jumps the view
  }
  function finishEggs() {
    stop(); G.phase = 'done';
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

  function onClick(e) {
    const t = e.target.closest('[data-a]'); if (!t || t.disabled || !G) return;
    e.stopPropagation();
    switch (t.dataset.a) {
      case 'egg': tapEgg(+t.dataset.i); break;
      case 'shoo': shoo(); break;
      case 'mgStart': if (G.kind === 'eggs') startEggs(); break;
      case 'mgSkip': if (G.kind === 'eggs') skipEggs(); break;
      case 'mgNext': { const k = t.dataset.k; stop(); G = null; eggs(k); break; }
      case 'mgClose': close(); break;   // mid-game: nothing is collected, the eggs still wait
    }
  }
  return { eggs, close, open };
})();
