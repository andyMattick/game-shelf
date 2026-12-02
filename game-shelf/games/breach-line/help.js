/* Breach Line: the game explains itself. Pure functions over one seat's view (BL.view(st, pid)), shared by the UI and
 * the tests. They never change the state and read only what that seat may see (the same no-peek rule as the bots):
 * - intents: what every bug will do next Hive turn (the engine's own Hive move, run on a copy of the view);
 * - advice: the 💡 "what to do next" line, most useful first;
 * - mechStatus / sectorStatus: one status line for each mech, wall and city;
 * - diveChecklist / cardChecklist: why the Dive button or a card can't be used yet, each item ✓ or ✗ with its numbers;
 * - shotDamage / greedOptions: the numbers behind a raid shot and the greed-or-go choice;
 * - away: the "while you were away" summary of the others' turns;
 * - TOUR: the steps of the guided first game. */
(function (root) {
  'use strict';
  const BL = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.BL;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const mechNm = id => BL.MECHS[id].name;
  const bugNm = m => (m.boss ? BL.BOSS[m.kind].short : BL.BUG[m.kind].name);
  const colNm = s => BL.COLS[BL.colOf(s)].toLowerCase();
  const placeNm = (s, r) => `${BL.COLS[BL.colOf(s)]} ${BL.RING[r]}`;
  const where = m => `the ${colNm(m.s)} ${BL.RING[m.r]}`;
  const cardNm = id => BL.DCARDS[id].name;
  const sameCard = (a, b) => { const c = BL.DCARDS[a], d = BL.DCARDS[b]; return !!c && !!d && c.k === d.k && (c.ring || 0) === (d.ring || 0) && c.col === d.col; };
  const myAct = (v, pid) => v.phase === 'play' && v.turn.side === 'def' && v.turn.step === 'act' && v.turn.pid === pid;

  // ---------- what every bug will do next Hive turn ----------
  // The engine's own Hive move (an end turn) run on a copy of what the defenders can see: the bugs' moves at the start of
  // a Hive turn never depend on a hidden card, so this is what happens when the Hive turn starts, unless the defenders
  // change things first or a Hive card moves a bug later in that turn. Returns { mons, walls, cities, mechs } or null.
  function intents(v0) {
    if (v0.phase !== 'play' || v0.raid) return null;
    const st = v0, seat = BL.defenders(st)[0].id, v = BL.view(st, seat);
    v.turn = { side: 'def', step: 'act', pid: seat, n: st.turn.n }; v.pendingLevel = []; v.offer = null;
    Object.assign(v.hive, { deck: [], hand: [], offer: null, incoming: [], queued: 0 });
    const seq0 = v.fx.seq, after = BL.apply(v, seat, { t: 'end' }), F = after.fxq.filter(f => f.seq > seq0);
    const venom = st.hive.evo.includes('venom') ? 1 : 0, bosses = BL.bossesUp(st), rampage = bosses.some(b => BL.BOSS[b.kind].rampage);
    const by = {}, get = id => by[id] || (by[id] = { moves: [], ev: [] });
    for (const f of F) {
      if (f.kind === 'advance') { for (const mv of f.moves) get(mv.mon).moves.push(mv); }
      else if (f.kind === 'spawn' && f.by === 'brood') { const b = after.mons.find(m => m.boss && m.kind === 'brood' && m.s === f.s && m.r === f.r); if (b) get(b.id).ev.push({ kind: 'lay' }); }
      else if (f.mon != null && ['wall', 'city', 'claw', 'spit', 'boom', 'kill', 'hurt', 'heal'].includes(f.kind)) get(f.mon).ev.push(f);
    }
    const out = { mons: {}, walls: {}, cities: {}, mechs: {} };
    const push = (o, k, x) => (o[k] || (o[k] = [])).push(x);
    for (const m of st.mons) {
      const I = by[m.id] || { moves: [], ev: [] }, d = BL.def(m), lines = []; let mark = null, harm = false, dmgMech = null;
      const mv = I.moves.filter(x => !x.bump);
      const escort = !m.boss && bosses.length && !rampage && m.r <= 3;
      const nearBoss = escort ? bosses.slice().sort((x, y) => BL.dist(m, x) - BL.dist(m, y))[0] : null;
      if (mv.length) {
        const a = mv[0].from, b = mv[mv.length - 1].to, rings = b.r - a.r;
        const bAfter = nearBoss && (after.mons.find(x => x.id === nearBoss.id) || nearBoss);
        if (escort && (rings <= 0 || (b.s === bAfter.s && b.r === bAfter.r))) {
          const mc = st.mechs.find(q => BL.working(q) && BL.dist(q, bAfter) <= 1 && q.r < 4 && (BL.dist(b, q) < BL.dist(a, q)));
          const follows = a.s === nearBoss.s && a.r === nearBoss.r && b.s === bAfter.s && b.r === bAfter.r;
          lines.push(follows ? `Escorting ${bugNm(nearBoss)}: follows it to the ${placeNm(b.s, b.r)} and stays at its side, so cards can't target it` : mc ? `Escorting ${bugNm(nearBoss)}: moves to the ${placeNm(b.s, b.r)} to cut off ${mechNm(mc.id)}` : `Escorting ${bugNm(nearBoss)}: moves to the ${placeNm(b.s, b.r)} to guard it`);
          mark = { kind: 'move', to: b, escort: true };
        } else if (mv.some(x => x.over)) lines.push(`Flies over the ${BL.CITY[b.s]} wall onto the Coast`);
        else if (b.r === 4 && a.r === 4) lines.push(`Rampages along the coast to ${BL.CITY[b.s]}`);
        else if (b.r === 4) lines.push(`Goes through the broken wall onto the Coast at ${BL.CITY[b.s]}`);
        else lines.push(`Moves to the ${BL.RING[b.r]}${rings > 1 ? ` (${rings} rings: ${d.fly ? 'it flies' : m.kind === 'tumbler' ? 'it rolls' : rampage ? 'the Swarm Queen drives it' : 'Swift Legs'})` : ''}${b.r === 3 && !d.fly ? `, right under the ${BL.CITY[b.s]} wall` : ''}`);
        if (!mark) mark = { kind: 'move', to: b, fly: !!d.fly };
      }
      for (const e of I.ev) {
        if (e.kind === 'wall') { harm = true; const t = e.foam ? `Hits the ${BL.CITY[e.s]} wall: the foam soaks it up` : e.spit ? `Spits down the ${BL.CITY[e.s]} wall from the Shelf` : m.kind === 'blister' ? `Blows up the ${BL.CITY[e.s]} wall, and itself` : `Smashes the ${BL.CITY[e.s]} wall down`; lines.push(t); mark = { kind: e.spit ? 'spit' : 'wall', wall: e.s, to: mark && mark.to, foam: !!e.foam }; push(out.walls, e.s, { mon: m.id, text: `${bugNm(m)}: ${t.charAt(0).toLowerCase() + t.slice(1)}` }); }
        else if (e.kind === 'city') { harm = true; const t = `Smashes ${BL.CITY[e.s]}: ${e.hp ? 'half its lights go out' : 'the city falls!'}`; lines.push(t); mark = { kind: 'city', city: e.s, to: mark && mark.to, falls: !e.hp }; push(out.cities, e.s, { mon: m.id, text: `${bugNm(m)}: ${t.charAt(0).toLowerCase() + t.slice(1)}` }); }
        else if (e.kind === 'claw') { harm = true; lines.push(`Blocked by ${mechNm(e.mech)}: claws it for ${e.dmg}`); mark = { kind: 'claw', mech: e.mech }; dmgMech = { mech: e.mech, dmg: e.dmg }; push(out.mechs, e.mech, { mon: m.id, dmg: e.dmg, text: `${bugNm(m)} claws it for ${e.dmg}` }); }
        else if (e.kind === 'spit' && e.mech != null) { harm = true; lines.push(`Spits acid at ${mechNm(e.mech)} from range: ${1 + venom} damage`); mark = { kind: 'spit', mech: e.mech }; push(out.mechs, e.mech, { mon: m.id, dmg: 1 + venom, text: `${bugNm(m)} spits at it for ${1 + venom}` }); }
        else if (e.kind === 'boom') { harm = true; const hit = st.mechs.filter(q => BL.working(q) && q.s === e.s && q.r === e.r); lines.push(`Explodes on ${hit.map(q => mechNm(q.id)).join(' and ') || 'a mech'}: ${m.claw + venom} damage to every mech there`); mark = { kind: 'boom', mech: hit.length ? hit[0].id : null }; for (const q of hit) push(out.mechs, q.id, { mon: m.id, dmg: m.claw + venom, text: `${bugNm(m)} explodes on it for ${m.claw + venom}` }); }
        else if (e.kind === 'hurt' && !e.mech) lines.push(`Takes ${e.dmg} doing it (${e.hp} health left)`);
        else if (e.kind === 'kill' && !I.ev.some(x => x.kind === 'boom') && m.kind !== 'blister') lines.push('It dies doing it');
        else if (e.kind === 'heal') lines.push(`Heals every hurt bug 1 (${e.n} of them)`);
        else if (e.kind === 'lay') lines.push('Lays a new crawler in its space');
      }
      if (!lines.length) {
        if (m.frozen) { lines.push(m.boss && m.kind === 'tide' ? 'Holds still' : 'Frozen: skips its next move'); mark = { kind: 'frozen' }; }
        else if (escort && nearBoss.s === m.s && nearBoss.r === m.r) { lines.push(`Escorting ${bugNm(nearBoss)}: stays at its side, so cards can't target it`); mark = { kind: 'guard' }; }
        else lines.push('Stays where it is');
      }
      if (m.boss && mv.length) { const b = mv[mv.length - 1].to; if (b.r < 3) lines.push(`Heading out toward the ${BL.CITY[b.s]} wall: ${3 - b.r} more ring${3 - b.r > 1 ? 's' : ''} to the Shallows`); }
      out.mons[m.id] = { lines, mark, harm, dmgMech };
    }
    return out;
  }

  // ---------- damage numbers (the same sums as the engine's hurtMon) ----------
  // what one play of a card or order does to a bug: { dmg, kills, flips }
  function playDamage(v, x, m) {
    const c = x.t === 'play' ? BL.DCARDS[x.card] : null, mc = x.mech != null ? v.mechs[x.mech] : null;
    const capped = m.boss && (BL.BOSS[m.kind].plated || m.power >= 3);
    let d = 0, flips = false;
    if (x.t === 'pilot' && x.kind === 'brawl') d = BL.punch(mc);
    else if (x.t === 'pilot' && x.kind === 'missiles') d = BL.def(m).fly ? 2 : 1;
    else if (c) {
      if (c.k === 'hit') { if (m.curled) flips = true; else d = v.sonar ? (m.boss ? 2 : m.hp) : 1; }
      else if (c.k === 'wing') { if (m.curled) flips = true; else d = v.sonar && !m.boss ? m.hp : 2; if (capped) d = Math.min(d, 1); }
      else if (c.k === 'lance') d = m.boss ? 3 : m.hp;
      else if (c.k === 'plasma') d = (mc.id === 2 ? 3 : 2) + (mc.gear.includes('core') ? 2 : 0);
      else if (c.k === 'charge') d = BL.punch(mc) + 1;
      else if (c.k === 'grapple') d = BL.punch(mc);
    }
    return { dmg: d, kills: d >= m.hp, flips };
  }
  // what a raid shot does: { dmg (before plates), part, card }
  function shotDamage(v, mc, part, cardId) {
    const c = cardId != null ? BL.DCARDS[cardId] : null, k = c ? c.k : 'strike';
    let d = BL.punch(mc) + 1;
    if (k === 'charge') d += 1; else if (k === 'grapple') d += part.startsWith('wp') ? 0 : 1;
    else if (k === 'plasma') d += (mc.id === 2 ? 3 : 2) + (mc.gear.includes('core') ? 2 : 0);
    else if (k === 'hit') d += 1;
    return { dmg: d + (k === 'wing' ? 2 : 0), strip: k === 'grapple' && part.startsWith('wp'), through: k === 'wing' ? 2 : 0, evade: k === 'jets', heal: k === 'dock' ? 2 : 0 };
  }
  // what is left of a part of the Mother: plates + health
  function partLeft(v, part) { const M = v.mother; if (part.startsWith('wp')) { const w = M.wp[+part[2]]; return { plates: w.plates, hp: w.hp }; } if (part === 'guard') return { plates: 0, hp: M.guards }; if (part === 'heart') return { plates: 0, hp: M.heart }; return { plates: 0, hp: M.core }; }
  const partNm = p => (p === 'guard' ? 'the brood guards' : p === 'heart' ? 'her brood heart' : p === 'core' ? 'her core' : `the ${BL.COLS[+p[2]]} claw`);

  // ---------- status lines ----------
  // I: the intents, if the caller has them already
  function mechStatus(v, id, I) {
    const mc = v.mechs[id], mx = BL.maxArmor(mc), nx = BL.XP_AT[mc.level], xp = nx ? `XP ${mc.xp}/${nx}` : `XP ${mc.xp} (top level)`;
    if (mc.diving) return { level: 'ok', text: `🌀 below in the hive cavern · ${mc.armor}/${mx} armour` };
    if (mc.down) return { level: 'danger', text: `⚠ disabled: back in action at 2 armour (now ${mc.armor}; the dock repairs 1 a turn)` };
    if (I === undefined) I = intents(v);
    const thr = I && I.mechs[id] ? I.mechs[id].reduce((n, x) => n + x.dmg, 0) : 0;
    const shield = mc.gear.includes('shield') ? 1 : 0, dmg = Math.max(0, thr - shield);
    if (dmg >= mc.armor) return { level: 'danger', text: `⚠ takes ${dmg} next Hive turn with ${mc.armor} armour: it would be disabled` };
    const order = v.turn.side === 'def' && v.turn.step === 'act' ? (v.used && v.used['m' + id] ? 'order used' : 'ready for an order') : '';
    if (dmg) return { level: 'warn', text: `⚔ takes ${dmg} next Hive turn (${mc.armor}/${mx} armour)${order ? ' · ' + order : ''}` };
    return { level: 'ok', text: `⚙ ${[order, `${mc.armor}/${mx} armour`, xp].filter(Boolean).join(' · ')}` };
  }
  function sectorStatus(v, s, I) {
    if (I === undefined) I = intents(v);
    const wHit = I && I.walls[s] && I.walls[s].length, cHit = I && I.cities[s] && I.cities[s].length;
    const sea = v.mons.filter(m => m.s === s && m.r <= 3).length;
    const wall = !v.walls[s] ? { level: 'danger', text: '🧱 wall down: bugs walk through to the city' } : wHit ? { level: 'warn', text: `🧱 wall up · ⚠ hit next Hive turn` } : { level: 'ok', text: `🧱 wall up${v.fort[s] ? ' and foamed' : ''} · ${plural(sea, 'bug')} in this sector` };
    const ch = v.cities[s];
    const city = !ch ? { level: 'danger', text: `💀 ${BL.CITY[s]} has fallen` } : cHit ? { level: 'danger', text: `🔥 ${BL.CITY[s]} is hit next Hive turn${ch === 1 ? ': it would fall' : ''}` } : { level: ch === 1 ? 'warn' : 'ok', text: ch === 1 ? `🏙 ${BL.CITY[s]}: hit once, one more hit and it falls` : `🏙 ${BL.CITY[s]}: standing (falls on its second hit)` };
    return { wall, city };
  }

  // ---------- checklists for blocked actions ----------
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  const item = (items, key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
  // the Dive order: every requirement with a tick or a cross
  function diveChecklist(v, pid, id) {
    const mc = v.mechs[id], items = [], RS = BL.RING;
    item(items, 'turn', myAct(v, pid), myAct(v, pid) ? 'your turn for orders' : 'wait for your turn');
    const open = (v.breach || 0) > 0 && !v.raid && v.mother.phase < 4;
    item(items, 'rift', open, v.raid ? 'another mech is already below' : open ? `the rift is open (${plural(v.breach, 'dive')} ready)` : 'the rift is shut: beat a boss to open it');
    if (mc.down || mc.diving) { item(items, 'mech', false, mc.diving ? 'it is below already' : 'disabled: it needs repairs first'); return done(items); }
    const used = !!(v.used && v.used['m' + id]); item(items, 'order', !used, used ? 'its order is used this turn' : 'its order is free this turn');
    item(items, 'ring', mc.r <= 1, mc.r <= 1 ? `in the ${RS[mc.r]}` : `in the ${RS[mc.r]}: dive from the Deep or Trench (${plural(mc.r - 1, 'ring')} further in)`);
    item(items, 'armour', mc.armor >= 2, `${mc.armor} armour (needs 2)`);
    const here = v.mons.filter(m => m.s === mc.s && m.r === mc.r).length; item(items, 'clear', !here, here ? `${plural(here, 'bug')} in its space: clear ${here === 1 ? 'it' : 'them'} first` : 'no bug in its space');
    return done(items);
  }
  // a card in hand: is there anything to use it on? ([{ ok, key, text }], with what it would reach)
  function cardChecklist(v, pid, id) {
    const c = BL.DCARDS[id], items = [], col = c.col != null ? BL.COLS[c.col].toLowerCase() : '';
    item(items, 'turn', myAct(v, pid), myAct(v, pid) ? 'your turn' : 'wait for your turn');
    const work = v.mechs.filter(BL.working), shielded = m => m.boss && BL.escorted(v, m);
    let n = 0, why = '';
    const count = (list, none) => { n = list.length; why = none; };
    switch (c.k) {
      case 'hit': { const any = v.mons.filter(m => m.r > 0 && BL.colOf(m.s) === c.col && (m.r === c.ring || m.r === 4)); count(any.filter(m => !shielded(m)), any.length ? `only ${bugNm(any[0])} is there, shielded by its escort` : `no ${col} bug in the ${BL.RING[c.ring]} or on the Coast`); break; }
      case 'wing': { const any = v.mons.filter(m => m.r > 0 && BL.colOf(m.s) === c.col); count(any.filter(m => !shielded(m)), any.length ? `only ${bugNm(any[0])} is there, shielded by its escort` : `no ${col} bug from the Trench to the Coast`); break; }
      case 'flak': count([0, 1, 2].filter(k => v.mons.some(m => BL.colOf(m.s) === k && BL.def(m).fly)), 'no flyer (Dartwing or Hollowwing) on the board'); break;
      case 'rebuild': count(v.walls.filter(w => !w), 'every wall is standing'); break;
      case 'foam': count(v.walls.filter((w, s) => w && !v.fort[s]), 'no standing wall without foam'); break;
      case 'lance': count(v.mons.filter(m => !shielded(m)), v.mons.length ? 'the only bugs are shielded bosses' : 'no bugs on the board'); break;
      case 'freeze': count(v.mons.filter(m => !m.frozen && !(m.boss && m.kind === 'tide')), 'no bug it can freeze'); break;
      case 'repel': count(v.mons.filter(m => !m.boss && m.r >= 1), 'no small bug outside the Deep'); break;
      case 'sonar': count(v.sonar ? [] : [1], 'Sonar Lock is on already'); break;
      case 'resupply': count([1], ''); break;
      case 'charge': count(work.filter(mc => v.mons.some(m => BL.dist(mc, m) <= 2 + (mc.id === 1 ? 1 : 0) && !(shielded(m) && BL.dist(mc, m) > 0))), work.length ? 'no bug within 2 spaces of a mech (Kestrel 3)' : 'no mech in action'); break;
      case 'grapple': count(work.filter(mc => v.mons.some(m => BL.dist(mc, m) <= (mc.gear.includes('cable') ? 1 : 0) && !(shielded(m) && BL.dist(mc, m) > 0))), work.length ? 'no bug in a mech\'s space' : 'no mech in action'); break;
      case 'plasma': count(work.filter(mc => v.mons.some(m => BL.dist(mc, m) <= (mc.id === 2 ? 2 : 1) && !shielded(m))), work.length ? 'no bug within 1 space of a mech (Lantern 2)' : 'no mech in action'); break;
      case 'jets': count(work, 'no mech in action'); break;
      case 'tow': count(work.filter(mc => mc.r >= 3 && [mc.s, (mc.s + 1) % 6, (mc.s + 5) % 6].some(s => !v.walls[s])), v.walls.every(Boolean) ? 'every wall is standing' : 'no mech in the Shallows or on the Coast next to a broken wall'); break;
      case 'dock': count(v.mechs.filter(mc => !mc.diving && mc.armor < BL.maxArmor(mc)), 'every mech has full armour'); break;
    }
    const yes = { flak: `flyers in ${plural(n, 'colour')}`, rebuild: `${plural(n, 'wall')} down`, foam: `${plural(n, 'wall')} to foam`, dock: `${plural(n, 'mech')} to repair`, sonar: 'ready to lock on' }[c.k] || (c.mech ? `${plural(n, 'mech')} can use it` : `${plural(n, 'bug')} in reach`);
    if (c.k !== 'resupply') item(items, 'target', n > 0, n > 0 ? yes : why);
    return done(items);
  }

  // ---------- what to do next ----------
  // [{ pri, k, text, mon?, s?, r?, mech?, sector? }] most useful first. Uses only the seat's view.
  function advice(v, pid) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    const P = v.players[pid]; if (!P || v.phase !== 'play') return out;
    const T = v.turn, act = BL.actor(v);
    if (P.side === 'hive') return hiveAdvice(v, pid, out, add);
    if (T.step === 'offer' && v.offer && v.offer.to === pid) { add(100, 'offer', `${v.players[v.offer.from].name} offers ${cardNm(v.offer.give)} for your ${cardNm(v.offer.take)}: trade if it helps the team`); return sortA(out); }
    if (act !== pid) { add(10, 'wait', T.side === 'hive' ? 'The Hive is moving. Hover or tap any bug to see what it will do next.' : `${v.players[act] ? v.players[act].name : 'A teammate'} is taking a turn. Hover or tap anything for its card.`); return sortA(out); }
    if (T.step === 'level') { const L = v.pendingLevel[0]; add(100, 'level', `${mechNm(L.mech)} reached level ${L.level}: pick one piece of gear below (it keeps it all game)`, { mech: L.mech }); return sortA(out); }
    if (T.step === 'raid') return raidAdvice(v, pid, out, add);
    if (T.step === 'raidGo') { const g = greedOptions(v); add(100, 'greed', g.safe ? `Way out at ${g.way}, ${mechNm(g.mech)} has ${g.armor} armour: one more shot is safe (her claw hits for ${g.claw})` : `${g.why}: shoot back up now (+3 XP, and her damage stays)`); return sortA(out); }
    if (T.step !== 'act') return out;
    const L = BL.legal(v, pid), I = intents(v), hand = v.hands[pid] || [];
    const plays = L.filter(x => x.t === 'play'), orders = L.filter(x => x.t === 'pilot');
    // 1. bugs that hit a city or a wall next Hive turn, and what in reach stops them
    for (const m of v.mons) {
      const it = I && I.mons[m.id]; if (!it || !it.mark) continue;
      const k = it.mark.kind; if (k !== 'city' && k !== 'wall' && k !== 'spit') continue; if (k === 'spit' && it.mark.wall == null) continue; if (it.mark.foam) continue;
      const target = k === 'city' ? `${BL.CITY[it.mark.city]}${it.mark.falls ? ' (it would fall)' : ''}` : `the ${BL.CITY[it.mark.wall]} wall`;
      const fix = stopper(v, pid, m, plays, orders, hand);
      const base = k === 'city' ? (it.mark.falls ? 97 : 94) : 84;
      add(base + (fix.good ? 3 : 0), k === 'city' ? 'city' : 'wall', `The ${bugNm(m)} in ${where(m)} ${k === 'spit' ? 'spits down' : 'smashes'} ${target} next turn: ${fix.text}`, { mon: m.id, s: m.s, r: m.r });
    }
    // 2. a mech that would be disabled next Hive turn
    for (const mc of v.mechs) {
      if (!BL.working(mc)) continue; const thr = I && I.mechs[mc.id]; if (!thr) continue;
      const dmg = Math.max(0, thr.reduce((n, x) => n + x.dmg, 0) - (mc.gear.includes('shield') ? 1 : 0));
      if (dmg < mc.armor) continue;
      const step = orders.some(x => x.mech === mc.id && x.kind === 'move'), dock = plays.find(x => BL.DCARDS[x.card].k === 'dock' && x.mech === mc.id);
      add(82, 'mech', `${mechNm(mc.id)} takes ${dmg} next turn with ${mc.armor} armour: ${step ? 'step it out of reach' : dock ? 'Dock Repair patches it +2' : 'it will be towed to a dock'}`, { mech: mc.id });
    }
    // 3. the rift: dive now, or get a mech ready to
    const dive = orders.find(x => x.kind === 'dive');
    if (dive) add(92, 'dive', `The rift is open: ${mechNm(dive.mech)} can dive now (tap it, then 🌀 Dive) and strike the Mother`, { mech: dive.mech });
    else if ((v.breach || 0) > 0 && !v.raid) {
      // the mech that can get there: a step into an empty Deep or Trench space this turn first, then the closest
      let best = null;
      for (const mc of v.mechs) {
        if (!BL.working(mc) || mc.armor < 2) continue; const c = diveChecklist(v, pid, mc.id);
        const mv = orders.filter(x => x.mech === mc.id && x.kind === 'move' && x.to.r <= 1 && !v.mons.some(m => m.s === x.to.s && m.r === x.to.r)).sort((a, b) => b.to.r - a.to.r)[0];
        const sc = (mv ? 0 : 10) + Math.max(0, mc.r - 1) + (c.missing.includes('order') ? 3 : 0) + (c.missing.includes('clear') ? 1 : 0);
        if (!best || sc < best.sc) best = { mc, sc, mv, c };
      }
      if (best) add(70, 'rift', best.mv ? `The rift is open: step ${mechNm(best.mc.id)} into the ${placeNm(best.mv.to.s, best.mv.to.r)} and it can dive next turn` : `The rift is open (${plural(v.breach, 'dive')}): ${mechNm(best.mc.id)} can't dive yet, ${best.c.first.slice(2)}`, { mech: best.mc.id });
    }
    // 4. a boss: coming (the swarm feeds it) or up (shielded by its escort, or open to cards)
    const H = v.hive, small = BL.smallUp(v).length, pw = BL.bossPower(v);
    if (H.incoming.length) {
      const c = v.hc[H.incoming[0].id], names = c && c.k !== 'hidden' ? (c.k === 'twin' ? [c.boss, c.boss2] : [c.boss]).map(b => BL.BOSS[b].short).join(' and ') : 'A boss';
      if (pw > 0) { const need = small - (pw * 4 - 1); add(78, 'power', `${names} rises next Hive turn: ${small} bugs up = +${pw} power. Kill ${need} and it rises with ${pw > 1 ? `+${pw - 1}` : 'no extra power'}`); }
      else add(30, 'power', `${names} rises next Hive turn. Fewer than 4 bugs up, so it gets no extra power`);
    }
    for (const b of BL.bossesUp(v)) {
      const esc = v.mons.filter(o => !o.boss && o.s === b.s && o.r === b.r).length;
      const hitB = plays.concat(orders).filter(x => x.mon === b.id).map(x => ({ x, d: playDamage(v, x, b) })).sort((p, q) => q.d.dmg - p.d.dmg)[0];
      if (esc && !hitB) add(72, 'shield', `${BL.BOSS[b.kind].short} (${b.hp} health) is shielded by ${plural(esc, 'escort')} in ${where(b)}: kill ${esc === 1 ? 'it' : 'them'}, or send a mech into its space to brawl`, { mon: b.id, s: b.s, r: b.r });
      else if (hitB) add(74, 'boss', `${BL.BOSS[b.kind].short} has ${b.hp} health: ${doer(v, hitB.x)} hits it for ${hitB.d.dmg}${hitB.d.kills ? ' and beats it: the rift opens' : ''}`, { mon: b.id, s: b.s, r: b.r });
    }
    // 5. walls down, hurt mechs
    const reb = plays.find(x => ['rebuild', 'tow'].includes(BL.DCARDS[x.card].k));
    if (reb) { const s = reb.sector, near = v.mons.filter(m => m.s === s && m.r <= 3).length; add(near ? 66 : 48, 'rebuild', `The ${BL.CITY[s]} wall is down${near ? ` with ${plural(near, 'bug')} in its sector` : ''}: ${cardNm(reb.card)} puts it back`, { sector: s }); }
    for (const mc of v.mechs) {
      if (mc.diving) continue; const dk = plays.find(x => BL.DCARDS[x.card].k === 'dock' && x.mech === mc.id);
      if (dk && (mc.down || mc.armor <= 2)) add(mc.down ? 64 : 50, 'repair', `${mechNm(mc.id)} is ${mc.down ? 'disabled' : `down to ${mc.armor} armour`}: Dock Repair gives it ${mc.r === 4 && v.cities[mc.s] ? 'full armour at this dock' : '+2'}`, { mech: mc.id });
    }
    // 6. a good shot anywhere: a card that kills a bug, closest to the wall first
    const kills = plays.filter(x => x.mon != null).map(x => { const m = v.mons.find(q => q.id === x.mon); return { x, m, d: playDamage(v, x, m) }; }).filter(o => o.m && o.d.kills && !o.m.boss && BL.DCARDS[o.x.card].k !== 'lance').sort((a, b) => (BL.DCARDS[a.x.card].mech ? 1 : 0) - (BL.DCARDS[b.x.card].mech ? 1 : 0) || b.m.r - a.m.r || a.m.hp - b.m.hp);
    if (kills.length) { const o = kills[0], who = doer(v, o.x); add(36 + o.m.r * 2, 'shot', `${who.charAt(0).toUpperCase() + who.slice(1)} kills the ${bugNm(o.m)} in ${where(o.m)}`, { mon: o.m.id, s: o.m.s, r: o.m.r }); }
    // 7. a hand with nothing to use: discard and draw once
    if (!plays.length && hand.length && !v.used.discard) add(34, 'discard', `None of your cards has a target now: Discard & draw swaps one (once a turn)`);
    // 8. mechs without an order
    const idle = v.mechs.filter(mc => BL.working(mc) && !v.used['m' + mc.id] && orders.some(x => x.mech === mc.id));
    if (idle.length) { const mc = idle[0], br = orders.find(x => x.mech === mc.id && x.kind === 'brawl'); add(22, 'order', br ? `${mechNm(mc.id)} can brawl the ${bugNm(v.mons.find(m => m.id === br.mon))} in its space for ${BL.punch(mc)}` : `${mechNm(mc.id)} has no order yet: tap it to step (a mech in a bug's space blocks it)`, { mech: mc.id }); }
    add(5, 'end', `Done? End turn: the bugs move, then the Hive plays ${plural(BL.quota(v) + (v.mother.phase >= 3 ? 1 : 0), 'card')}`);
    return sortA(out);
  }
  const sortA = a => a.sort((x, y) => y.pri - x.pri);
  // who does it, in words: "your Red Railgun", "Anvil (brawl)"
  function doer(v, x) {
    if (x.t === 'play') { const c = BL.DCARDS[x.card]; return `your ${c.name}${x.mech != null && c.mech ? ` (${mechNm(x.mech)})` : ''}`; }
    return `${mechNm(x.mech)} (${x.kind === 'missiles' ? 'missiles' : 'brawl'})`;
  }
  // the best way to stop a bug this turn: kill it, block it, freeze it, or hurt it
  function stopper(v, pid, m, plays, orders, hand) {
    const on = plays.concat(orders).filter(x => x.mon === m.id || (x.mons && x.mons.includes(m.id))).map(x => ({ x, d: playDamage(v, x, m) }));
    const kill = on.filter(o => o.d.kills && !(o.x.t === 'play' && BL.DCARDS[o.x.card].k === 'lance')).sort((a, b) => (a.x.t === 'play' ? 0 : 1) - (b.x.t === 'play' ? 0 : 1))[0] || on.find(o => o.d.kills);
    if (kill) return { good: true, text: `${doer(v, kill.x)} ${kill.x.t === 'play' ? 'kills' : 'kills'} it${m.hp > 1 ? ` (${m.hp} health)` : ''}` };
    const d = BL.def(m);
    if (!d.fly && !d.bomb && !d.spit) { const blk = orders.find(x => x.kind === 'move' && x.to.s === m.s && x.to.r === m.r); if (blk) return { good: true, text: `step ${mechNm(blk.mech)} into its space to block it` }; }
    const fr = plays.find(x => x.mon === m.id && BL.DCARDS[x.card].k === 'freeze'); if (fr) return { good: true, text: 'Flash Freeze holds it for a turn' };
    const rp = plays.find(x => x.mon === m.id && BL.DCARDS[x.card].k === 'repel'); if (rp) return { good: true, text: 'Repel sends it back to the Deep' };
    const hurt = on.filter(o => o.d.dmg > 0).sort((a, b) => b.d.dmg - a.d.dmg)[0];
    if (hurt) return { good: false, text: `${doer(v, hurt.x)} hits it for ${hurt.d.dmg} (it has ${m.hp} health)` };
    const flip = on.find(o => o.d.flips); if (flip) return { good: false, text: `${doer(v, flip.x)} flips it open (it's curled up)` };
    const col = BL.COLS[BL.colOf(m.s)], ring = m.r === 4 ? 'Coast' : BL.RING[m.r];
    return { good: false, text: m.r === 0 ? 'nothing reaches the Deep but Orbital Lance or a mech' : `nothing in hand reaches it (a ${col} ${['', 'Depth Charge', 'Railgun', 'Shore Battery', 'hit card'][m.r]} or ${col} Strike Wing would; ${ring})` };
  }
  // a raid round: the strongest shot on the part closest to breaking
  function raidAdvice(v, pid, out, add) {
    const L = BL.legal(v, pid).filter(x => x.t === 'shot'), mc = v.mechs[v.raid.mech];
    let best = null;
    // plates soak damage first; Grapple rips a claw's plates off and Strike Wing goes straight through them
    for (const x of L) { const left = partLeft(v, x.part), sd = shotDamage(v, mc, x.part, x.card), need = left.plates + left.hp, eff = sd.dmg + (sd.strip ? left.plates : 0), breaks = eff >= need, sc = (breaks ? 100 : 0) + Math.min(eff, need) * 10 - need + (x.card == null ? 1 : 0); if (!best || sc > best.sc) best = { x, sc, sd, need, breaks }; }
    if (best) add(100, 'raid', `Round ${v.raid.round} of ${BL.RAID_MAX}: strike ${partNm(best.x.part)}${best.x.card != null ? ` with ${cardNm(best.x.card)}` : ''} for ${best.sd.dmg}${best.breaks ? `: ${best.x.part === 'guard' ? 'that kills them' : best.x.part === 'core' ? 'that kills her' : 'that breaks it'}` : ` (it needs ${best.need})`}`, { part: best.x.part, card: best.x.card });
    return sortA(out);
  }
  // greed or go: the two choices with their numbers
  function greedOptions(v) {
    const R = v.raid, mc = v.mechs[R.mech], fury = v.mother.phase >= 3 ? 1 : 0, claw = 2 + fury + (v.hive.evo.includes('venom') ? 1 : 0);
    const next = R.way + 1, exitCost = next >= 4 ? (next - 3) * 2 : 0, worst = claw + exitCost - (mc.gear.includes('shield') ? 1 : 0);
    const why = mc.armor <= worst ? `Her claw (${claw})${exitCost ? ` and the squeeze out (${exitCost})` : ''} could disable ${mechNm(mc.id)} (${mc.armor} armour)` : exitCost ? `One more round closes the way out: coming up would cost ${exitCost} armour` : '';
    return { mech: mc.id, armor: mc.armor, way: R.way, round: R.round, claw, exitCost, worst, safe: !why, why, stayText: `About ${BL.punch(mc) + 1} damage. Then she answers (her claw hits for ${claw}) and the way out goes to ${next}${exitCost ? `: coming up then costs ${exitCost} armour` : ''}.`, goText: `Now, with ${mc.armor} armour${R.way >= 4 ? ` (the squeeze costs ${(R.way - 3) * 2})` : ''}: +3 XP, and her damage stays for the next raid.` };
  }
  // the Hive seat (Be the Hive): a short line from what the Hive can see
  function hiveAdvice(v, pid, out, add) {
    const T = v.turn, H = v.hive; if (BL.actor(v) !== pid) { add(10, 'wait', 'The defenders are moving. Hover any mech for its card.'); return sortA(out); }
    if (T.step === 'evolve') add(100, 'evolve', 'Pick an evolution: it lasts all game');
    else if (T.step === 'raidHive') { const mc = v.mechs[v.raid.mech], claw = 2 + (v.mother.phase >= 3 ? 1 : 0) + (H.evo.includes('venom') ? 1 : 0); add(100, 'defend', mc.armor <= claw ? `${mechNm(mc.id)} has ${mc.armor} armour: Claw (${claw}) would drag it out wrecked` : `${mechNm(mc.id)} has ${mc.armor} armour, the way out is at ${v.raid.way}: Seal traps a greedy diver, Claw hurts it`); }
    else if (T.step === 'hive') {
      const L = BL.legal(v, pid);
      if (L.some(x => x.t === 'boss')) add(100, 'boss', 'Your boss rises: tap a sector. Far from the mechs it can gather its escort.');
      else { const left = BL.quota(v) + H.extra - H.played, down = v.walls.map((w, s) => (w ? -1 : s)).filter(s => s >= 0 && v.cities[s]); add(90, 'play', left > 0 ? `Play ${plural(left, 'more card')}.${down.length ? ` The ${BL.CITY[down[0]]} wall is down: bugs there go straight for the city.` : ' Bugs come up in the Deep of the sector you tap (at most 2 a sector).'}` : 'Quota played: end the Hive turn', { sector: down[0] }); }
    }
    return sortA(out);
  }

  // ---------- while you were away ----------
  // fxs: the events since your last turn (from your view's fx queue). Returns short lines, most important first.
  function away(fxs, v, pid) {
    const L = [], C = BL.CITY, mechDmg = {}, newBugs = [0, 0, 0], kills = {}, rep = {};
    for (const f of fxs) {
      if (f.kind === 'wall' && !f.up && !f.foam) L.push([9, `🧱 The ${C[f.s]} wall ${f.spit ? 'was spat down' : f.quake ? 'crumbled in a Seaquake' : 'fell'}`]);
      else if (f.kind === 'wall' && f.foam) L.push([4, `🫧 Foam on the ${C[f.s]} wall soaked a hit`]);
      else if (f.kind === 'city') L.push([10, f.hp ? `🔥 ${C[f.s]} was hit: one more hit and it falls` : `💀 ${C[f.s]} fell`]);
      else if ((f.kind === 'claw' || f.kind === 'spit' || f.kind === 'mclaw') && f.mech != null && !f.back) mechDmg[f.mech] = (mechDmg[f.mech] || 0) + (f.dmg || 1);
      else if (f.kind === 'boom' && f.mon != null) { for (const mc of v.mechs) if (mc.s === f.s && mc.r === f.r) mechDmg[mc.id] = (mechDmg[mc.id] || 0) + 2; }
      else if (f.kind === 'disabled') L.push([9, `⚠ ${mechNm(f.mech)} was disabled and towed to a dock (back at 2 armour)`]);
      else if (f.kind === 'spawn') newBugs[BL.colOf(f.s)]++;
      else if (f.kind === 'flare') L.push([8, `⚠ The rift flared: ${f.bosses.map(b => BL.BOSS[b].short).join(' and ')} rises next Hive turn`]);
      else if (f.kind === 'boss') L.push([8, `👹 ${BL.BOSS[f.bug].name} rose in the ${colNm(f.s)} Deep${f.power ? ` (+${f.power} power)` : ''}`]);
      else if (f.kind === 'evolve') L.push([7, `🧬 The Hive evolved: ${BL.EVO[f.evo].name} (${BL.EVO[f.evo].text.replace(/\.$/, '')})`]);
      else if (f.kind === 'retal') L.push([7, `🔥 Retaliation: 3 crawlers in the ${colNm(f.sector)} Deep`]);
      else if (f.kind === 'kill' && f.pid != null && f.pid !== pid) kills[f.pid] = (kills[f.pid] || 0) + 1;
      else if (f.kind === 'breach') L.push([8, '🌀 A boss went down: the rift is open']);
      else if (f.kind === 'repair' && f.how === 'dock') rep[f.mech] = (rep[f.mech] || 0) + f.n;
      else if (f.kind === 'level') L.push([6, `⭐ ${mechNm(f.mech)} reached level ${f.level}`]);
      else if (f.kind === 'tide') L.push([5, `🌊 The Endless Tide: tide ${f.n} rises`]);
    }
    for (const id in mechDmg) { const mc = v.mechs[+id]; if (!mc.down) L.push([7, `🦾 ${mechNm(+id)} took ${mechDmg[id]} damage (${mc.armor}/${BL.maxArmor(mc)} armour left)`]); }
    const nb = newBugs.reduce((a, b) => a + b, 0); if (nb) L.push([6, `🐜 ${plural(nb, 'new bug')} came up (${newBugs.map((n, i) => (n ? `${n} ${BL.COLS[i].toLowerCase()}` : '')).filter(Boolean).join(', ')})`]);
    for (const id in kills) L.push([4, `✅ ${v.players[+id].name} killed ${plural(kills[id], 'bug')}`]);
    for (const id in rep) { const mc = v.mechs[+id]; L.push([3, `🔧 ${mechNm(+id)} repaired +${rep[id]} (${mc.armor}/${BL.maxArmor(mc)})`]); }
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- the guided first game ----------
  // target: a CSS selector to highlight (the first match on screen); wait: 'act' moves on by itself when you play a card
  // or give an order while the step shows
  const TOUR = [
    { id: 'goal', title: 'Hold the line', target: '#cityRow', text: 'Giant bugs crawl <b>out</b> of the glowing rift in the middle, one ring each Hive turn: Deep, Trench, Shelf, Shallows. Then they smash the <b>sea wall</b> and the <b>city</b> behind it. Each city takes two hits. Lose all six and the coast is gone.' },
    { id: 'intents', title: 'See what they will do', target: '#intentBtn', text: 'The <b>arrows</b> on the water show where each bug goes next Hive turn; red ones hit a wall 💥 or a city 🔥. <b>Hover or tap any bug</b> for its card: its health, what reaches it, and "Next Hive turn:". 👁 turns the arrows off.' },
    { id: 'cards', title: 'Cards hit by colour and ring', target: '#panel .hand', text: 'A card has a <b>colour</b> and a <b>ring</b>: a <b>Red Railgun</b> hits a red bug in the Shelf (or on the red Coast). Depth Charge is the Trench, Shore Battery the Shallows. Strike Wings hit their colour anywhere for 2. Nothing reaches the Deep but Orbital Lance.' },
    { id: 'try', title: 'Try it now', target: '#panel .hand .card:not(.dead)', wait: 'act', text: 'Tap a <b>bright card</b>: the bugs it can reach <b>glow</b>. Then tap a glowing bug. (A dim card has nothing in reach; tap it to see why.) The tour moves on when you play.' },
    { id: 'mechs', title: 'Three mechs', target: '#mechBox', text: '<b>Anvil</b> punches hardest, <b>Kestrel</b> is fast, <b>Lantern</b> has the big plasma gun. Each gets <b>one order</b> a turn: tap it, then a lit space to step or a bug in its space to brawl. A mech standing in a bug\'s space <b>blocks</b> it. At 0 armour it is towed to a city dock to repair.' },
    { id: 'xp', title: 'Experience and gear', target: '#mechBox .mchip', text: 'Mechs earn <b>XP</b> for damage, kills and raids (+N XP pops up over the mech, and the bar on its chip fills). At 6, 16 and 32 XP it levels up: pick one of three pieces of <b>gear</b>, and the mech wears it.' },
    { id: 'boss', title: 'Bosses', target: '#tideBox', text: 'Once a tide the rift flares: <b>a boss is coming</b>. It gets <b>+1 power for every 4 small bugs</b> up when it rises, so clear them first. While small bugs share its space they <b>shield</b> it from cards: send a mech in.' },
    { id: 'dive', title: 'Dive into the rift', target: '#motherHp', text: 'Beat a boss and <b>the rift opens</b>. A mech in the Deep or Trench with 2+ armour can <b>dive</b>: each round it strikes the Hive Mother, she answers, and the way out closes. <b>Greed or go</b>: one more shot, or shoot back up. Kill her core in phase 3 to win.' },
    { id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'The 💡 line suggests the most useful next move, with the numbers. <b>Tap it</b> to look there. ✕ turns it off (back on from ☰). Replay this tour from ☰ or How to play.' }
  ];

  const BLHelp = { intents, advice, playDamage, shotDamage, partLeft, mechStatus, sectorStatus, diveChecklist, cardChecklist, greedOptions, away, sameCard, TOUR };
  if (typeof module !== 'undefined' && module.exports) module.exports = BLHelp; else root.BLHelp = BLHelp;
})(typeof window !== 'undefined' ? window : globalThis);
