/* Stick Pilot online: the rules, with no screens, so node can test them.
 * A game is a row of days. Each day has four steps, and everybody does every step at the same time:
 *   hangar   pick a fare, repair, inspect, shop, then say you are ready (or sit the day out)
 *   fly      everybody is ready: all take off together and share the sky
 *   results  everybody is down: who earned what, and who beat whom
 *   over     after the last day: the company worth the most wins
 * Every third day of a taxi game is an air race; a race game is all air races.
 * make = { taxi(day, n, g), race(day, g) } builds a day's fares or course (ui.js knows the map; this file does not).
 * Bots are players with bot: true. make.botPick(g, p) chooses for them, make.botFly(g, p) says how the flight goes. They
 * are always ready at once, so nobody ever waits for one. g.world = 0 to 3, or 'mix' for a different world every day. */
(function (root) {
  'use strict';
  const PRIZE = [500, 300, 150, 75, 40], LATE = 0.75; // an air race pays the first five who land it, and never the last one; and what the slower of two pilots on one fare hands back
  const COLORS = ['#e2382c', '#2f6fd0', '#2ea05a', '#ff8a1f', '#8e4ec6', '#1fa3a3'];
  const who = (g, cid) => g.players.find(p => p.cid === cid);
  const inDay = g => g.players.filter(p => !p.gone);

  function newGame(o, make) {
    const g = { mode: o.mode === 'race' ? 'race' : 'taxi', days: o.days || 6, world: o.world || 0, day: 0, phase: 'results', v: 0,
      players: o.seats.map((s, i) => ({ cid: s.cid, name: s.name, color: COLORS[i % COLORS.length], bot: !!s.bot, skill: s.skill || null, worth: 1500, won: 0, ready: null, res: null, next: false, gone: false })) };
    startDay(g, make); return g;
  }
  const isRace = (g, day) => g.mode === 'race' || day % 3 === 0;
  function startDay(g, make) {
    g.v++;
    if (g.day >= g.days) { g.phase = 'over'; g.place = standings(g).map(p => p.cid); return; }
    g.day++; g.phase = 'hangar'; g.kind = isRace(g, g.day) ? 'race' : 'taxi';
    const n = inDay(g).length; g.today = g.kind === 'race' ? make.race(g.day, g) : make.taxi(g.day, n, g); g.lines = {};
    for (const p of g.players) { p.ready = p.gone ? { sit: true } : p.bot ? make.botPick(g, p) : null; p.res = null; p.next = p.gone || p.bot; p.adj = 0; }
  }
  const standings = g => g.players.slice().sort((a, b) => b.worth - a.worth || b.won - a.won);

  // pick: { job: index } or { sit: true }; worth: what the company is worth now
  function ready(g, cid, pick, worth, make) {
    const p = who(g, cid); if (!p || g.phase !== 'hangar') return false;
    p.ready = pick; if (worth != null) p.worth = worth; takeOff(g, make); return true;
  }
  function unready(g, cid) { const p = who(g, cid); if (!p || g.phase !== 'hangar' || !p.ready) return false; p.ready = null; return true; }
  function takeOff(g, make) {
    if (!g.players.every(p => p.ready)) return;
    for (const p of g.players) if (p.ready.sit) p.res = { kind: 'sat', sum: 0 };
    g.phase = 'fly'; g.v++;
    let lane = 0; for (const p of g.players) p.lane = p.ready.sit ? -1 : lane++; // whose level is whose, when mission command hands them out
    for (const p of g.players) if (p.bot && !p.res) { p.res = make.botFly(g, p); p.worth += p.res.sum || 0; }
    settle(g);
  }
  // res: taxi { kind, head, sum, paid, pay, air, to } or race { kind, race: seconds to the line, 0 = never crossed it, home: seconds when landed or 0, hit, loops, want }; worth after the flight
  function landed(g, cid, res, worth) {
    const p = who(g, cid); if (!p || g.phase !== 'fly' || p.res) return false;
    p.res = res; if (worth != null) p.worth = worth; settle(g); return true;
  }
  function settle(g) {
    if (g.phase !== 'fly' || !g.players.every(p => p.res)) return;
    g.phase = 'results'; g.v++; const line = (p, t, v) => { (g.lines[p.cid] = g.lines[p.cid] || []).push([t, v]); p.adj += v; p.adjAll = (p.adjAll || 0) + v; p.worth += v; };
    if (g.kind === 'race') {
      // the quickest over the line, out of those who then landed. race: their time, with the seconds for what they missed already in it
      const over = g.players.filter(p => p.res.race > 0).sort((a, b) => a.res.race - b.res.race), l = over.filter(p => p.res.home > 0), paid = Math.max(1, inDay(g).length - 1);
      l.forEach((p, i) => line(p, `${['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'][i]}, in ${p.res.race.toFixed(1)} seconds`, i < paid ? PRIZE[i] || 0 : 0));
      for (const p of over) if (!l.includes(p)) line(p, `Over the line in ${p.res.race.toFixed(1)} seconds, but never landed it. No prize`, 0);
      if (l.length) { l[0].won++; g.dayWinner = l[0].cid; } else g.dayWinner = null;
      return;
    }
    // two pilots on one fare: the customers go with whoever lands them first
    const by = {}; for (const p of g.players) if (p.ready && p.ready.job >= 0 && p.res.paid) (by[p.ready.job] = by[p.ready.job] || []).push(p);
    for (const k in by) {
      const l = by[k].sort((a, b) => a.res.air - b.res.air); if (l.length < 2) continue;
      line(l[0], `Beat ${l.slice(1).map(p => p.name).join(' and ')} to the same customer`, 0);
      for (const p of l.slice(1)) line(p, `${l[0].name} had the customer there ${(p.res.air - l[0].res.air).toFixed(1)} seconds sooner`, -Math.round(p.res.pay * LATE));
    }
    const best = g.players.slice().sort((a, b) => ((b.res.sum || 0) + b.adj) - ((a.res.sum || 0) + a.adj))[0], v = (best.res.sum || 0) + best.adj;
    if (v > 0) { best.won++; g.dayWinner = best.cid; } else g.dayWinner = null;
  }
  function next(g, cid, make) {
    const p = who(g, cid); if (!p || g.phase !== 'results') return false; p.next = true;
    if (g.players.every(q => q.next)) startDay(g, make); return true;
  }
  const waitingOn = g => (g.phase === 'over' ? [] : g.players.filter(p => !p.bot && (g.phase === 'hangar' ? !p.ready : g.phase === 'fly' ? !p.res : !p.next)).map(p => p.cid));
  // the others have waited long enough: go on without the people who have not answered this step
  function goOn(g, make) {
    const late = waitingOn(g).map(c => who(g, c)); if (!late.length) return false;
    if (g.phase === 'hangar') { for (const p of late) p.ready = { sit: true }; takeOff(g, make); }
    else if (g.phase === 'fly') { for (const p of late) p.res = { kind: 'late', sum: 0 }; settle(g); }
    else { for (const p of late) p.next = true; startDay(g, make); }
    return true;
  }
  function quit(g, cid, make) { const p = who(g, cid); if (!p || p.gone) return false; p.gone = true; if (g.phase === 'hangar') { p.ready = { sit: true }; takeOff(g, make); } else if (g.phase === 'fly') { if (!p.res) p.res = { kind: 'late', sum: 0 }; settle(g); } else if (g.phase === 'results') { p.next = true; if (g.players.every(q => q.next)) startDay(g, make); } return true; }

  const api = { newGame, ready, unready, landed, next, goOn, quit, waitingOn, standings, isRace, who, PRIZE, LATE, COLORS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StickNet = api;
})(typeof window !== 'undefined' ? window : globalThis);
