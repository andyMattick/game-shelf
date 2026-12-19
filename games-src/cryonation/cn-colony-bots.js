/* CryoNation Colony bots: one per layer, with a personality from its creed (data/colony.json "bots").
 * A bot only reads what every seat can see: never the deck orders, the hidden danger in the deep (mission.hid), the
 * next planet card or a record ANGEL is still holding back (tests/colony-nopeek.js shuffles those and checks). Its
 * small randomness is a hash of public facts, never the game's dice. It returns one legal action; it never mutates. */
(function (G) {
  'use strict';
  const CN = G.CN, C = CN.colony;
  const X = () => G.CN_DATA.colony;
  const FACS = C.FACS;
  const P = fac => X().bots[fac];
  const coin = (st, fac, salt) => CN.hash01('bot', fac, st.round, st.nlog, st.step && st.step.k, salt || 0);
  function spiteOf(st, fac) { const s = P(fac).spite; if (s === 'leader') { const l = C.leader(st); return l === fac ? FACS.filter(f => f !== fac).sort((a, b) => st.f[b].inf - st.f[a].inf)[0] : l; } return s; }
  const itemVal = { renown: 3, relic: 3.5, refined: 2, energy: 1.2, ore: 1.3, scrap: 1.3, food: 1.1 };
  function missionVal(st, m) {
    const d = C.mdef(m.def), t = C.threatShown(st, m);
    return d.reward.reduce((a, i) => a + itemVal[i], 0) / 2.2 - t.mid / 6 - (t.deep ? 1 : 0);
  }
  function pick(list, score) { let best = null, bs = -1e9; for (const x of list) { const s = score(x); if (s > bs) { bs = s; best = x; } } return best; }

  C.botAction = function (st, fac) {
    const s = st.step, ch = C.choices(st);
    if (!s || s.who !== fac) return null;
    const p = P(fac), spite = spiteOf(st, fac);
    switch (s.k) {
      case 'slot': {
        const m = st.missions[s.mission], v = missionVal(st, m);
        return pick(ch, c => (c.fac === fac ? v * 2 + 1 : c.fac === spite ? -v * 1.2 : 0) + coin(st, fac, c.fac) * 0.3);
      }
      case 'wake': {
        // wake enough to keep the seat, and more when food allows
        const want = Math.min(s.max, st.supply.food >= 6 ? 8 : st.supply.food >= 4 ? 6 : 4);
        return pick(ch, c => -Math.abs(c.n - want) + (c.n >= 4 ? 2 : 0));
      }
      case 'give': {
        // keep every later faction matchable (or lose the seat); best to own faction, worst to the spite target
        const later = C.order(st).filter(f => st.ph.order.indexOf(f) > 0);
        const val = c => { const x = st.col[c.colonist]; return x.role === 'engineer' ? (x.fac === s.fac ? 3 : 1.5) : x.role === 'soldier' ? 2 : 1; };
        return pick(ch, c => {
          const rest = st.ph.left.filter(id => id !== c.colonist);
          const ok = matchable(st, rest, later) ? 10 : 0;
          const v = val(c);
          return ok + (s.fac === fac ? v : s.fac === spite ? -v * 0.5 : v * 0.3) + (st.col[c.colonist].fac === s.fac ? 1.6 : 0); // sleepers go home to their own layer when they can
        });
      }
      case 'works': {
        // Public Works produce every round while staffed (works.everyRound): feed the colony a few rounds ahead, then guard and salvage
        const F = C.foodForecast(st), ahead = st.supply.food + F.net * 3 - s.left.length;
        const want = C.everyRound() ? (ahead < 4 ? 'food' : st.garrison < 2 ? 'training' : st.supply.scrap < 6 ? 'salvage' : ahead < 10 ? 'split' : 'training')
          : st.supply.food < 5 ? 'food' : st.garrison < 2 ? 'training' : st.supply.scrap < 4 ? 'salvage' : 'split';
        return ch.find(c => c.plan === want);
      }
      case 'build': {
        const builds = ch.filter(c => c.type === 'build');
        if (st.ph.fullAtStart && !st.ph.demolished) {
          // the colony is full: tear one down (someone else's, ideally the spite target's, and never a critical one we need)
          const dem = ch.filter(c => c.type === 'demolish');
          return pick(dem, c => { const b = st.buildings.find(x => x.iid === c.b), d = C.bdef(b.def), ctl = C.controller(st, b); return (ctl === spite ? 3 : 0) + (ctl === fac ? -5 : 0) + (d.critical ? -3 : 0) + (C.bOn(st, b) ? 0 : 2) - b.eng.length * 0.5 + coin(st, fac, c.b); });
        }
        if (!builds.length || st.ph.built >= (p.build > 0.6 ? 2 : 1)) return { type: 'buildDone' };
        const E = C.powerBalance(st);
        const need = b => {
          const d = C.bdef(b.id);
          let v = 1;
          if (d.make && d.make.food) v += st.supply.food < 6 ? 3 : 1;
          if (d.make && d.make.energy) v += E.have - E.need < 4 ? 3 : 0.5;
          if (d.aether && d.aether < 0) v += st.aether >= 14 ? 3 : 0;
          if (d.risky) v -= st.aether >= 18 ? 4 : 0.5;
          if (d.power > 0 && E.have - E.need - d.power < 1) v -= 2;
          if (d.hospital) v += st.hospital.length >= 2 ? 2 : 0;
          if (d.garrison) v += p.soldiers;
          return v + coin(st, fac, b.id) * 0.5;
        };
        const best = pick(builds, need);
        return need(best) > 1.2 ? best : { type: 'buildDone' };
      }
      case 'approve': {
        if (s.what === 'tech') { const arch = C.czar(st, 'architect'); return { type: 'approve', ok: st.aether < 20 && arch !== spite }; }
        const E = C.powerBalance(st), hc = C.czar(st, 'hole');
        const spare = st.supply.energy - s.levels * X().laser.energyPerLevel + E.make - E.need;
        return { type: 'approve', ok: spare >= 0 && (hc !== spite || coin(st, fac) < 0.4) && st.aether + C.laserAether(s.levels, s.refined) < 30 };
      }
      case 'post': {
        // post own-layer engineers where they take or keep control; keep one engineer whose skill a mission in our slot needs
        const mine = st.slots[fac] ? C.mdef(st.missions[st.slots[fac]].def).req.engineer : null;
        const keepOne = mine && C.handOf(st, fac).filter(c => c.role === 'engineer' && c.spec === mine).length === 1;
        const posts = ch.filter(c => c.type === 'post' && st.col[c.eng].fac === fac && !(keepOne && st.col[c.eng].spec === mine));
        if (posts.length) {
          const best = pick(posts, c => { const b = st.buildings.find(x => x.iid === c.b), ctl = C.controller(st, b); return (ctl === null ? 3 : ctl === fac ? -2 : b.eng.length < 2 ? 1 : -5) + (C.bOn(st, b) ? 1 : 0) + (C.bdef(b.def).critical ? 0.5 : 0); });
          const b = st.buildings.find(x => x.iid === best.b), ctl = C.controller(st, b);
          if (ctl !== fac) return best;
        }
        const en = ch.find(c => c.type === 'enlist');
        if (en && (st.f[fac].soldiers < 3 || coin(st, fac, 'en') < p.soldiers)) return en;
        return { type: 'ready' };
      }
      case 'soldiers': { const l = C.leader(st); return { type: 'approveSoldiers', ok: !(s.fac === l && st.f[l].inf - st.f[fac].inf >= 5 && s.fac !== fac) }; }
      case 'purge': {
        // only pull an engineer when it flips control away from a rival (or the seat is lost)
        const opts = ch.filter(c => c.eng).filter(c => {
          const b = st.buildings.find(x => x.eng.indexOf(c.eng) >= 0), before = C.controller(st, b);
          const after = (() => { const bb = { eng: b.eng.filter(e => e !== c.eng) }; return C.controller(st, bb); })();
          return after !== before && before !== fac && (after === fac || (before === spite && coin(st, fac, c.eng) < 0.5));
        });
        return opts.length ? opts[0] : { type: 'purge', eng: null };
      }
      case 'place': return placeTurn(st, fac);
      case 'casualty': {
        const tot = FACS.reduce((a, f) => a + (st.roundHurt[f] || 0), 0) + st.ph.cur.hurt.length;
        const facsHurt = new Set(FACS.filter(f => st.roundHurt[f] > 0).concat(st.ph.cur.hurt.map(id => st.col[id].fac)));
        return pick(ch, c => {
          const x = st.col[c.colonist];
          let v = 0;
          if (x.holder === fac) v -= 3;
          if (x.holder === spite) v += 1.5;
          if (tot >= 1 && facsHurt.size === 1 && !facsHurt.has(x.fac)) v += 4; // keep the seat: never all one faction
          if (x.role === 'engineer') v -= 0.5;
          return v + coin(st, fac, c.colonist) * 0.2;
        });
      }
      case 'reward': {
        const items = s.items;
        return pick(ch, c => { const v = itemVal[items[c.item]]; return s.fac === fac ? v : s.fac === spite ? -v : -Math.abs(v - 1.5); });
      }
      case 'stabilize': return ch.find(c => c.ok) && (st.hole.lost >= 1 || st.hole.depth <= 3 || p.deep > 0.5) ? ch.find(c => c.ok) : { type: 'stabilize', ok: false };
      case 'laser': {
        const fires = ch.filter(c => c.levels > 0);
        if (!fires.length) return ch[0];
        const E = C.powerBalance(st);
        return pick(ch, c => {
          if (!c.levels) return 0.2;
          const ae = C.laserAether(c.levels, c.refined);
          const nextThr = (X().aether.thresholds[st.nextThr] || { at: 99 }).at;
          let v = p.deep * 1.6 * c.levels - (c.levels > 1 ? 0.8 : 0) + (st.hole.depth <= 2 ? 0.8 : 0);
          if (st.aether + ae >= nextThr) v -= 4;
          if (st.aether + ae >= 30) v -= 5;
          if (st.supply.energy - c.levels * X().laser.energyPerLevel + E.make - E.need < 0) v -= 2;
          if (c.refined) v += 0.5; else v -= ae * 0.22;
          return v - 1 + coin(st, fac, c.levels) * 0.6;
        });
      }
      case 'power': {
        return pick(ch, c => { const b = st.buildings.find(x => x.iid === c.b), d = C.bdef(b.def), ctl = C.controller(st, b); return (d.critical ? -10 : 0) + (ctl === spite ? 2 : 0) + (ctl === fac ? -3 : 0) + d.power * 0.5; });
      }
      case 'penalty': {
        if (s.cause && s.cause === fac) return ch.find(c => c.fac === (coin(st, fac, 'pen') < p.honest ? fac : spite));
        const top = FACS.filter(f => f !== fac).sort((a, b) => st.f[b].inf - st.f[a].inf)[0];
        return ch.find(c => c.fac === (s.cause || top)); // nobody caused it: the strongest pays
      }
    }
    return ch[0];
  };

  // can each faction in `facs` still get a colonist who serves them, from `left`?
  function matchable(st, left, facs) {
    if (!facs.length) return true;
    const [f, ...rest] = facs;
    const cands = left.filter(id => C.serves(st, st.col[id], f));
    if (!cands.length) return left.length === 0;
    for (const id of cands) if (matchable(st, left.filter(x => x !== id), rest)) return true;
    return false;
  }
  C.matchable = matchable;

  // a mission turn: send a group where it most likely tips the mission into success, or hold back
  function placeTurn(st, fac) {
    const p = P(fac), F = st.f[fac], hand = C.handOf(st, fac);
    const civs = hand.filter(c => c.role !== 'engineer'), engs = hand.filter(c => c.role === 'engineer');
    const sc = C.czar(st, 'security') === fac;
    let best = null, bs = 0.4 + (1 - p.risk) * 0.6;
    for (const m of C.openMissions(st)) {
      const d = C.mdef(m.def), cr = C.crew(st, m), t = C.threatShown(st, m);
      const own = m.fac === fac, spiteSlot = m.fac === spiteOf(st, fac);
      const deep = C.levelOf(d.site) >= 3;
      // what would we send?
      const group = { units: [], soldiers: 0, garrison: 0 };
      const needC = Math.max(0, d.req.civilians - cr.civs.length), needS = Math.max(0, d.req.soldiers - cr.soldiers);
      const eng = engs.find(e => e.spec === d.req.engineer && (e.fac !== fac || own || coin(st, fac, e.id) < 0.5));
      if (!cr.met.engineer && eng && !cr.ok) group.units.push(eng.id);
      const nC = cr.ok ? 1 : Math.min(civs.length, Math.max(1, needC <= civs.length ? needC : Math.min(2, civs.length)));
      for (const c of civs.slice(0, nC)) group.units.push(c.id);
      if (!group.units.length && engs.length && cr.ok) group.units.push(engs[0].id);
      // soldiers: enough dice to beat the threat we can see, as far as our nerve and our barracks go
      const wantDice = Math.ceil((t.mid + (t.deep ? 3 : 0)) / 3.5) - cr.soldiers;
      group.soldiers = Math.max(0, Math.min(F.soldiers, Math.round(wantDice * (0.4 + p.soldiers * 0.6))));
      if (!cr.met.civilians && !group.units.length && needS > 0 && needS <= F.soldiers) group.soldiers = Math.max(group.soldiers, needS);
      if (sc && st.garrison > 0 && wantDice - group.soldiers > 0 && (own || C.levelOf(d.site) >= 2)) group.garrison = Math.min(st.garrison, wantDice - group.soldiers);
      if (!group.units.length && !group.soldiers && !group.garrison) continue;
      // will it succeed?
      const afterC = cr.civs.length + group.units.length, afterS = cr.soldiers + group.soldiers + group.garrison;
      const afterE = cr.met.engineer || group.units.some(id => st.col[id].role === 'engineer' && st.col[id].spec === d.req.engineer);
      // others may join: count the people the other factions still hold (public), at half
      const others = FACS.filter(f => f !== fac).reduce((a, f) => a + st.f[f].hand.length, 0) * 0.5;
      const gap = d.req.civilians - afterC;
      const succ = afterE || afterC >= d.req.civilians || afterS >= d.req.soldiers ? 1 : gap <= others ? (gap <= 1 ? 0.7 : 0.5) : 0.15;
      const risk = Math.max(0, (t.mid + (t.deep ? 2 : 0)) - afterS * 3.5) / 6;
      const myCivs = group.units.length > 0 || cr.civs.some(c => c.holder === fac);
      let v = succ * ((own ? 3.2 : 0) + (myCivs ? 1.4 : 0) + (spiteSlot ? -0.8 : 0) + missionVal(st, m) * 0.3);
      v -= risk * group.units.length * (1.1 - p.risk) * (succ < 0.5 ? 1.6 : 0.8);
      v -= group.soldiers * 0.08;
      if (deep) v += p.deep * 0.6;
      v += coin(st, fac, m.iid) * 0.3;
      if (v > bs) { bs = v; best = { type: 'send', mission: m.iid, units: group.units, soldiers: group.soldiers, garrison: group.garrison }; }
    }
    return best || { type: 'pass' };
  }
})(globalThis);
