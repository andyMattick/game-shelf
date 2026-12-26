/* Chicken Math: the first-game guide. A new player's first two seasons bring things in one at a time:
 *   Spring of year 1: the lot, collecting eggs, time with the birds, the market for eggs and feed, ending the season
 *   (the tour says where Market is; the note comes on the Market tab).
 *   Summer of year 1 on: the fair (and its tips and games), the special stall, the price board, hired help, chick
 *   school when there are chicks, fertile eggs, a dirty coop, more land.
 * One short note at a time, under the to-do row, when it matters; "Got it" and the next one comes when it is due.
 * Until a thing is pointed out, its button or panel waits (held): hired help, the back strip, "Just now", the
 * fertile-egg lots, the contract board and, before the first drive, the special stall's preview and the price board. Nothing is hidden for
 * good: everything is in How to play, and all of it shows from Summer (the back strip from Fall).
 * Only in a first game (the tour not yet seen when it began), and the menu turns it off (cm.guide). A guided game
 * keeps its place in the save (first, gseen). */
var CMGuide = (function () {
  'use strict';
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const UI = () => window.CM_UI;
  const S = () => UI() && UI().S;
  const on = () => LS.get('cm.guide', true) !== false;
  const active = () => { const s = S(); return !!(s && s.first && on() && !s.st.over); };
  // what waits until it is pointed out, and from which season (st.t) it shows anyway
  const HOLD = { helpers: 1, recent: 1, fert: 1, stall: 1, prices: 1, land: 2, contracts: 1, milestones: 1 };
  function held(k) { if (!active()) return false; const t = S().st.t; return HOLD[k] != null && t < HOLD[k]; }
  // the notes, in order of importance. when(st, F, tab): due now; go: where a tap on it takes you
  const NOTES = [
    { id: 'eggs', i: '🧺', when: (s, F) => s.t <= 1 && CM.nestN(F) > 0, txt: 'Last night\'s eggs wait in the nest boxes. Tap the basket on the coop to collect them.' },
    { id: 'pets', i: '🤲', when: (s, F) => s.t === 0 && !F.pets, txt: 'Tap a bird to meet her. Time with a bird (3 visits a season) adds hearts: more eggs.' },
    { id: 'drive', i: '🚚', when: (s, F, tab) => s.t === 0 && !F.tripped && tab === 'market', txt: 'Drive in: one button sells the eggs (they keep one night) and buys tonight\'s feed. Then drive home.' },
    { id: 'end', i: '🌙', when: (s, F) => s.t === 0 && F.tripped, txt: 'All done? End the season: pay the bills, then watch the night on your lot.' },
    { id: 'fair', i: '🎀', when: s => CM.isFair(s.t), txt: 'The county fair is tonight! The Fair tab shows what your birds score, how to raise it, and three fair-day games.', go: 'fair' },
    { id: 'contracts', i: '📋', when: (s, F) => s.t >= 1 && !!s.ctr && CM.signedN(s, F) < CM.SIGN_MAX, txt: 'Contracts pay cash to the farm that meets them best. Sign up for 2, free, on the Board.', go: 'board' },
    { id: 'stall', i: '⭐', when: (s, F, tab) => s.t >= 1 && tab === 'market' && s.market && s.market.stall, txt: 'A special stall comes to market each season, a different one each time: this time, the stall at the top.' },
    { id: 'prices', i: '📈', when: (s, F, tab) => s.t >= 1 && tab === 'market', txt: 'Prices move with what the farms sell and buy. The price board shows each price\'s chart and why it moved.' },
    { id: 'help', i: '🧑‍🌾', when: s => s.t >= 1, txt: 'Hired help: a farm kid, a chore hand, an egg collector and more, for a wage. The Hired help button is beside the lot.' },
    { id: 'school', i: '🎓', when: (s, F) => F.birds.some(b => b.s === 'c' && !CM.isDuck(b)) && !CM.tilesOf(F, 'school').length, txt: `Chicks! A chick school ($${CM.BUILD.school.p}) tells pullets from cockerels, vaccinates them and teaches lessons. Tap an empty square to build one.` },
    { id: 'hatch', i: '🐣', when: (s, F) => s.t >= 1 && CM.fertN(F) > 0, txt: 'Eggs from a coop with a rooster are fertile: give them to a broody hen, or set them in an incubator, to hatch chicks.' },
    { id: 'clean', i: '🧹', when: (s, F) => CM.homes(F).some(H => H.birds.length && CM.cleanOf(F, H.key).dirty), txt: 'Flies mean a dirty coop: tap it to clean it out yourself, or pay the crew.' },
    { id: 'land', i: '🌾', when: s => s.t >= 2, txt: `Short of room? Buy the back strip of the field: 2 more rows ($${CM.STRIP_P}).` }
  ];
  const MARKET = { drive: 1, stall: 1, prices: 1 };
  function current() {
    if (!active()) return null;
    const s = S(), st = s.st, F = st.farms[0], tab = UI().U.tab, seen = s.gseen || (s.gseen = []);
    if (UI().U.night || UI().U.tourAt >= 0 && UI().U.tourAt < 99) return null;
    // a note shows where it is about: the market's on the Market tab (never the lot's there), the rest on the lot
    for (const n of NOTES) if (seen.indexOf(n.id) < 0 && (tab === 'lot' || (tab === 'market' && MARKET[n.id] && !F.trip))) { try { if (n.when(st, F, tab)) return n; } catch (e) { /* a note never breaks the screen */ } }
    return null;
  }
  function noteHtml() {
    const n = current(); if (!n) return '';
    return `<div class="gnote" role="note" data-note="${n.id}"><span class="gi">${n.i}</span><span class="gt"${n.go ? ` data-a="tab" data-tab="${n.go}" role="button" tabindex="0"` : ''}>${esc(n.txt)}</span><button class="btn small" data-a="guideOk" data-id="${n.id}" type="button">Got it</button></div>`;
  }
  function ok(id) { const s = S(); if (!s) return; s.gseen = s.gseen || []; if (s.gseen.indexOf(id) < 0) s.gseen.push(id); }
  function toggle() { const v = !on(); LS.set('cm.guide', v); const s = S(); if (v && s) s.first = true; return v; }
  return { held, noteHtml, ok, toggle, on, active, NOTES };
})();
