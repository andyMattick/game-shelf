// Rule E (Andy, Dec 18): no space numbers anywhere a player reads. Plays bot games in both modes and scans every text the
// help modules write (reports, game log, advice, best rides, cards, checklists, tips, flows, tour), on both sides, for a
// stop id used as a place: "at 34", "to 120", "stop 7", "34 Sedalia", "(stop 5)". node tests/no-numbers.js
'use strict';
const JJ = require('../engine.js'), H = require('../help.js'), JG = require('../gang.js'), GH = require('../gang-help.js');
const names = JJ.MAP.stops.map(s => s.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const BAD = [/\b(at|to|from|on|near|stop|stops)\s+\d{1,3}\b(?![–-]|\s*(bags?|moves?|trails?|rounds?|stops?|tickets?|riders?|officers?|%|of|more|left|a|the)\b)/i, new RegExp(`\\b\\d{1,3}\\s+(${names.join('|')})\\b`), /\(stop \d+\)/i, /\[\[s:/];
let checks = 0, bad = []; const scan = (where, x) => { const t = typeof x === 'string' ? x : JSON.stringify(x); checks++; for (const re of BAD) { const m = t.replace(/\[\[s:\d+\]\]/g, 'PLACE').match(re); if (m) { bad.push(`${where}: "${m[0]}" in ${t.slice(Math.max(0, m.index - 40), m.index + 60)}`); return; } } };
const strs = o => { const out = []; (function walk(v) { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') for (const k of Object.keys(v)) if (!['to', 'from', 'at', 'pi', 'id', 'target', 'anchor'].includes(k)) walk(v[k]); })(o); return out.join(' | '); };
for (let g = 0; g < 6; g++) { // classic
  const k = 2 + (g % 4), players = [{ name: 'J', side: 'j', bot: true }]; for (let i = 0; i < k; i++) players.push({ name: 'L' + i, side: 'l', bot: true });
  let st = JJ.newGame({ players, lawmen: k, seed: 300 + g, secretSeed: 9 + g }), n = 0;
  while (st.phase === 'play' && n++ < 300) {
    for (const side of ['j', 'l']) { const v = H.view(st, side);
      scan('news', strs(H.newsItems(v))); scan('log', strs(H.gameLog(v, side))); scan('advice', strs(H.advice(v, side, { mine: side === 'j' ? [0] : [1, 2] })));
      if (st.turn > 0 || side === 'j') scan('rides', strs(H.rideOptions(v, side === 'j' ? 0 : st.turn || 1)));
      for (const s of [1, 20, 45, 99, 120, 160, 200, st.secret.pos]) { scan('stopCard', strs(H.stopCard(v, s, side, []))); scan('why', strs(H.whyNotRide(v, side === 'j' ? 0 : 1, s))); }
      scan('status', strs(H.jesseStatus(v))); scan('away', strs(H.away(st.fx.ev, v, side, side === 'j' ? [0] : [1])));
      for (const e of st.fx.ev) scan('flow', strs(H.flowOf(e.rob ? { kind: 'rob', rob: e.rob, bags: e.bags } : e, { tk: st.pieces.map(p => p.tickets), loot: st.loot }, side, v)));
      if (side === 'j') { scan('tips', strs([H.trickTip(v, 'back'), H.trickTip(v, 'fresh'), H.wantedCard(v), H.trickNotes(v)])); for (const L of JJ.jesseLegs(st).slice(0, 5)) scan('mode', strs(H.modeTip(v, 0, L))); }
    }
    st = JJ.apply(st, st.turn, JJ.botAction(st, st.turn));
  }
  scan('end', st.reason); scan('endnews', strs(H.newsItems(H.view(st, 'l'))));
}
for (let g = 0; g < 3; g++) { // Gang v Gang
  let st = JG.newGame({ players: [{ name: 'G', side: 'j', bot: true }, { name: 'L', side: 'l', bot: true }], seed: 700 + g, secretSeed: 5 + g, opts: g === 2 ? { rivals: false } : undefined }), n = 0;
  while (st.phase === 'play' && n++ < 900) {
    if (n % 3 === 0) for (const side of ['j', 'l']) { const v = GH.view(st, side);
      scan('g-news', strs(GH.newsItems(v))); scan('g-log', strs(GH.gameLog(v, side))); scan('g-advice', strs(GH.advice(v, side, { who: [0], mine: [1, 2, 3, 4, 5] })));
      if (side === 'j') for (let r = 0; r < 6; r++) scan('g-rider', strs(GH.riderStatus(v, r)));
      for (const s of [1, 20, 45, 99, 120, 160, 200]) scan('g-card', strs(GH.stopCard(v, s, side, [])));
      if (side === 'j' && st.turn === 0) { const r0 = JG.nextRider(st); if (r0 >= 0) { const who = [r0]; scan('g-rides', strs(GH.rideOptions(v, who, {}))); scan('g-wanted', strs(GH.wantedCard(v, who))); for (const s of [1, 99, 200]) scan('g-why', strs(GH.whyNotRide(v, who, s))); } }
    }
    const a = JG.botAction(st, st.turn); if (!a) break; st = JG.apply(st, st.turn, a);
  }
  scan('g-end', st.reason);
}
console.log(`no-numbers: ${checks} texts scanned, ${bad.length} with a stop number`); for (const b of [...new Set(bad)].slice(0, 12)) console.log('FAIL', b);
process.exit(bad.length ? 1 : 0);
