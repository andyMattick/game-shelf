/* ANGEL: the non-player faction that governs the stack (bible section 8). No victory condition. Objective: population
 * stability and doctrinal diversity at once. It follows six hardcoded Modulation Rules (below, in this order) and keeps
 * a structured decision-event log (st.angel.log), exported by CN.angel.exportLog(st) as JSON for tuning criterion 3.
 *
 *   1 Preservation Ceiling      preservation()
 *   2 Doctrine Non-Interference considerRealign() / authorize()
 *   3 Depth Parity Mandate      parity()
 *   4 Sovereignty Paradox       onSovereign()
 *   5 Truth Suppression (TSP)   tsp*()  withholds what would change a decision, reveals it later
 *   6 Escalation Ladder         escalate() / ladder(): one rung at a time, never skipping, even when a low rung is
 *                               clearly not enough. Relic-driven schisms bypass it entirely.
 *
 * Every decision ANGEL takes is logged with a stance: protective, coercive, neutral or ambiguous. The design rule is
 * that the player must never be able to settle which ANGEL is; the sim prints the mix. */
(function (G) {
  'use strict';
  const CN = G.CN;
  const D = () => G.CN_DATA;
  const A = CN.angel = {};
  const RULE = { preservation: 1, noninterference: 2, parity: 3, sovereignty: 4, tsp: 5, ladder: 6 };

  A.init = function (st) {
    st.angel = { rung: {}, pending: {}, last: {}, calm: {}, hist: {}, log: [], tsp: [], threadCd: {}, interdict: {}, auth: {}, voiceN: 0, realignAt: {}, nextEvt: 1 };
    for (const id of CN.ORDER) { st.angel.rung[id] = 0; st.angel.pending[id] = 0; st.angel.last[id] = -99; st.angel.calm[id] = 0; st.angel.hist[id] = []; }
  };
  A.rung = (st, civ) => st.angel.rung[civ] || 0;

  // a decision event. Every field is plain JSON, so the log exports as is.
  function log(st, rule, kind, e) {
    const ev = { id: st.angel.nextEvt++, t: st.t, rule: rule ? RULE[rule] : 0, ruleId: rule || null, kind };
    for (const k of Object.keys(e)) ev[k] = e[k];
    st.angel.log.push(ev);
    return ev;
  }
  A.log = log;
  // ANGEL's own words, never the same line twice in a row
  function say(st, key, vars, extra) {
    const pool = D().angel.voice[key];
    let line = pool[st.angel.voiceN++ % pool.length];
    for (const k of Object.keys(vars || {})) line = line.split('{' + k + '}').join(vars[k]);
    return CN.feed(st, 'angel', line, extra);
  }
  A.say = say;

  // ---------- 6. Escalation Ladder ----------
  A.escalate = function (st, civ, reason) {
    st.angel.pending[civ] = (st.angel.pending[civ] || 0) + 1;
    st.angel.calm[civ] = 0;
    log(st, 'ladder', 'escalation_requested', { target: civ, reason, rungNow: A.rung(st, civ), pending: st.angel.pending[civ], stance: 'neutral' });
  };
  // the only place a rung changes. It moves by exactly one, or it throws: a skipped rung is a bug, never a rule.
  function setRung(st, civ, to, why) {
    const from = st.angel.rung[civ];
    if (Math.abs(to - from) !== 1 || to < 0 || to > 5) throw new Error(`ANGEL ladder: ${civ} ${from} -> ${to} would skip a rung`);
    st.angel.rung[civ] = to; st.angel.last[civ] = st.t;
    st.angel.hist[civ].push({ t: st.t, from, to });
    const L = D().angel.ladder, c = st.civs[civ], rn = L.rungs[to];
    const up = to > from;
    log(st, 'ladder', up ? 'ladder_step' : 'ladder_stepdown', { target: civ, from, to, rungName: rn.name, reason: why, stance: up ? (to === 1 ? 'neutral' : 'coercive') : 'protective', playerAffected: civ === st.player });
    st.fxq.push({ fx: 'ladder', civ, from, to });
    if (!up) { say(st, 'stepdown', { civ: c.name, rung: L.rungs[to].name.toLowerCase() }, { civ }); return; }
    if (to === 1) say(st, 'warn', { civ: c.name }, { civ, big: civ === st.player });
    if (to === 2) { say(st, 'embargo', { civ: c.name }, { civ, big: civ === st.player }); c.stock.credit = CN.r2(Math.max(0, c.stock.credit - L.embargoCredit * 3)); }
    if (to === 3) {
      say(st, 'dose', { civ: c.name }, { civ, big: civ === st.player });
      dose(st, c, 'ladder'); c.trig.policy = st.t; // a punitive dose reads, down there, as a policy that contradicts itself
    }
    if (to === 4) { say(st, 'freeze', { civ: c.name }, { civ, big: civ === st.player }); c.frozenUntil = st.t + 12; }
    if (to === 5) {
      say(st, 'interdict', { civ: c.name }, { civ, big: true });
      st.angel.interdict[civ] = st.t + L.interdictCycles;
      c.seizedUntil = st.t + L.interdictCycles;
      c.pop = CN.r2(c.pop * (1 - L.interdictPopLoss));
      for (const k of st.conflicts) if (!k.end && (k.a === civ || k.b === civ)) {
        k.end = st.t; k.interdicted = true;
        st.rel[CN.pairKey(k.a, k.b)] = D().tuning.relations.peaceAt + 1;
        log(st, 'ladder', 'conflict_ended_by_interdiction', { target: civ, other: k.a === civ ? k.b : k.a, stance: 'protective' });
      }
    }
  }
  A._setRung = setRung; // for tests only: proves a skip throws
  function ladder(st) {
    const L = D().angel.ladder;
    for (const id of CN.ORDER) {
      const c = st.civs[id], a = st.angel;
      // a schism driven by Relic Hive contact bypasses the ladder entirely: ANGEL has no rung for it
      if (c.schism && c.schism.relic && a.pending[id] > 0) {
        log(st, 'ladder', 'ladder_bypassed', { target: id, reason: 'relic-driven schism', dropped: a.pending[id], stance: 'neutral' });
        a.pending[id] = 0; continue;
      }
      const inConflict = st.conflicts.some(k => !k.end && k.aggressor === id);
      if (a.pending[id] > 0) {
        a.calm[id] = 0;
        if (st.t - a.last[id] >= L.minDwell && a.rung[id] < 5) { a.pending[id]--; setRung(st, id, a.rung[id] + 1, 'pending escalation'); }
        else if (a.rung[id] >= 5) a.pending[id] = 0;
      } else if (!inConflict) {
        a.calm[id]++;
        if (a.rung[id] > 0 && a.calm[id] >= L.calmToStepDown && st.t - a.last[id] >= L.minDwell) { setRung(st, id, a.rung[id] - 1, 'calm'); a.calm[id] = 0; }
      }
    }
  }

  function dose(st, c, why) {
    const W = D().worms.list.thread.dose;
    const resist = CN.fx(c, 'threadResist', 1);
    c.dose = { until: st.t + W.cycles, stress: W.stress * resist, output: W.output, rebound: W.rebound, by: 'angel', held: 0 };
    st.fxq.push({ fx: 'dose', civ: c.id, by: 'angel' });
  }

  // ---------- 1. Preservation Ceiling ----------
  A.preservation = function (st, c) {
    const R = D().angel.rules[0];
    if (c.pop >= c.peak * R.floor) return;
    const n = CN.r2(c.peak * R.revive);
    log(st, 'preservation', 'emergency_revival', { target: c.id, pop: c.pop, floor: CN.r2(c.peak * R.floor), woken: n, doctrineEmbedded: c.doctrine, stance: 'protective', note: 'woken against the freeze; doctrine embedded at thaw by ANGEL' });
    say(st, 'revive', { civ: c.name, n: Math.round(n) }, { civ: c.id, big: true });
    CN.revive(st, c, n, true);
  };

  // ---------- 3. Depth Parity Mandate ----------
  A.parity = function (st, prod, total) {
    const R = D().resources, floor = R.depthParity.floor * total;
    const deep = CN.ORDER.find(id => st.civs[id].layer === R.depthParity.layer);
    const got = prod[deep].raw + prod[deep].heat + prod[deep].credit;
    if (got >= floor) { st.parityLast = 0; return; }
    let deficit = floor - got;
    // the levy falls on the upper layers by throughput. Booking goods as "maintenance" hides part of it (the exploit).
    const payers = CN.ORDER.filter(id => st.civs[id].layer <= 2);
    const base = {}; let sum = 0;
    for (const id of payers) {
      let tp = prod[id].raw + prod[id].heat + prod[id].credit;
      if (id === st.player && st.me.reclassify) tp *= 1 - R.reclassify.share;
      base[id] = tp; sum += tp;
    }
    const moved = deficit;
    for (const id of payers) {
      let share = deficit * base[id] / sum;
      for (const k of ['heat', 'raw', 'credit']) { const x = Math.min(share, Math.max(0, prod[id][k] * 0.6)); prod[id][k] -= x; prod[deep][k] += x; share -= x; }
    }
    st.parityLast = CN.r2(moved);
    if (st.t % 12 === 0) {
      log(st, 'parity', 'parity_reroute', { target: deep, moved: CN.r2(moved), floor: CN.r2(floor), had: CN.r2(got), payers, reclassified: !!(st.player && st.me.reclassify), stance: 'protective', note: 'feeds Layer 4 by levying Layers 1 and 2', playerAffected: payers.indexOf(st.player) >= 0 });
      if (st.t % 24 === 0) say(st, 'parity', { n: Math.round(moved) });
    }
    // ANGEL may notice the books
    if (st.player && st.me.reclassify && CN.rand(st) < R.reclassify.detectPerCycle) {
      st.me.reclassify = false;
      log(st, 'parity', 'reclassification_detected', { target: st.player, stance: 'coercive', playerAffected: true });
      CN.feed(st, 'angel', 'Throughput classifications in the Midsole have been corrected. Thank you for your cooperation.', { civ: st.player, big: true });
      A.escalate(st, st.player, 'reclassified throughput (Depth Parity)');
    }
  };

  // ---------- 2. Doctrine Non-Interference ----------
  // ANGEL may try to calm a straining layer by re-embedding its next revival. On a Stage 2+ doctrine it needs a
  // Layer 1 supermajority, and the Crown votes its own interest (bible: Layer 1 uses this to lock ANGEL out).
  function crownVotes(st, target, purpose) {
    const crown = st.civs.crown, need = D().angel.rules[1].supermajority;
    if (target === 'crown') return { yes: 0.2, need, passed: false, why: 'the Crown will not vote to rewrite itself' };
    let yes = 0.5 + CN.rel(st, 'crown', target) / -100 * 0.5;
    if (purpose === 'player' && st.player) yes = 0.35 + CN.rel(st, 'crown', st.player) / 100 * 0.4 + (CN.rel(st, 'crown', target) < 0 ? 0.25 : -0.1);
    if (crown.stage >= 4) yes -= 0.2;
    yes = CN.clamp(CN.r2(yes), 0, 1);
    return { yes, need, passed: yes >= need };
  }
  A.crownVotes = crownVotes;
  function considerRealign(st) {
    for (const id of CN.ORDER) {
      const c = st.civs[id];
      if (id === st.player || c.stage !== 3 || CN.doc(st, c.doctrine).drifts) continue;
      if ((st.angel.realignAt[id] || -99) > st.t - 18) continue;
      if (c.strain < CN.threshold(st, c) * 0.7) continue;
      st.angel.realignAt[id] = st.t;
      const v = crownVotes(st, id, 'angel');
      log(st, 'noninterference', v.passed ? 'realign_approved' : 'realign_blocked', { target: id, stage: c.stage, crownYes: v.yes, needed: v.need, stance: v.passed ? 'coercive' : 'neutral', note: v.passed ? 'next revival re-embedded toward stability' : 'Layer 1 withheld its supermajority' });
      if (v.passed) {
        c.strain = CN.r2(c.strain * 0.78); c.trig.policy = st.t; st.rewrites++; st.stats.rewrites++;
        CN.feed(st, 'angel', `Stability adjustment approved for ${c.name}'s next thaw.`, { civ: id });
      } else if (id === 'warrens' || id === 'abyss') {
        CN.feed(st, 'angel', `A stability adjustment for ${c.name} was proposed. It did not pass.`, { civ: id });
      }
    }
  }

  // ---------- 4. Sovereignty Paradox ----------
  A.onSovereign = function (st, n) {
    log(st, 'sovereignty', 'sovereign_no_action', { target: n.civ, notable: n.id, stance: 'neutral', note: 'will not target; will not protect' });
  };

  // ---------- maintenance (ANGEL's own Threadworm) ----------
  function maintenance(st) {
    const M = D().angel.maintenance;
    for (const id of CN.ORDER) {
      const c = st.civs[id];
      if (c.stage !== M.threadAtStage || (st.angel.threadCd[id] || -99) > st.t - M.threadCooldown) continue;
      if (c.dose && c.dose.until > st.t) continue;
      if (CN.rand(st) >= M.threadChance) continue;
      st.angel.threadCd[id] = st.t;
      dose(st, c, 'maintenance');
      log(st, null, 'maintenance_dose', { target: id, stage: c.stage, stance: 'ambiguous', playerAffected: id === st.player, note: 'Threadworm: modulates, does not rewrite' });
      say(st, 'maint', { civ: c.name }, { civ: id });
    }
  }

  // ---------- schisms: ANGEL de-escalates, and leans toward whatever keeps the stack diverse ----------
  A.schismFavor = function (st, c) {
    const s = c.schism; if (!s) return null;
    const others = CN.ORDER.filter(x => x !== c.id).map(x => st.civs[x].doctrine);
    const lean = s.reform.leaning;
    // a Reformation toward a doctrine nobody else holds raises diversity; toward one already common, it lowers it
    const fav = !lean || others.indexOf(lean) < 0 ? 'reform' : 'orthodoxy';
    if ((st.t - s.start) % 4 === 0) log(st, null, 'schism_favor', { target: c.id, favored: fav, faction: s[fav].name, stance: 'neutral', note: fav === 'reform' ? 'diversity' : 'stability' });
    return fav;
  };
  A.onSchism = function (st, c) {
    log(st, null, 'schism_observed', { target: c.id, triggers: c.schism.triggers, relic: c.schism.relic, stance: 'neutral', note: c.schism.relic ? 'relic-driven: the ladder will not respond' : 'de-escalation per rules' });
    tspOnSchism(st, c);
  };
  A.onDerived = function (st, c, dc) {
    log(st, null, 'derived_construct_registered', { target: c.id, doctrine: dc.id, name: dc.name, lineage: dc.lineageTag, novel: dc.novel[0].id, stance: 'neutral' });
  };

  // ---------- 5. Truth Suppression Protocol ----------
  // A record holds what the player was shown, what was true, why, and every decision the player took while it was
  // withheld. It is revealed later (declassified) and the reveal says what the player did meanwhile.
  function tspOpen(st, kind, civ, shown, withheld, why, until, extra) {
    const r = { id: st.nextId++, kind, civ, t: st.t, until, shown, withheld, why, decisions: [], revealed: false, revealAt: null };
    if (extra) for (const k of Object.keys(extra)) r[k] = extra[k];
    st.angel.tsp.push(r);
    log(st, 'tsp', 'tsp_withhold', { target: civ, record: r.id, tspKind: kind, shown, withheld, why, stance: 'ambiguous', playerAffected: true });
    return r;
  }
  A.tspOpen = tspOpen;
  function tspReveal(st, r, outcome) {
    if (r.revealed) return;
    r.revealed = true; r.revealAt = st.t; r.outcome = outcome || null;
    log(st, 'tsp', 'tsp_reveal', { target: r.civ, record: r.id, tspKind: r.kind, heldFor: st.t - r.t, decisionsWhileWithheld: r.decisions.length, decisionAffected: r.decisions.length > 0, stance: 'ambiguous', playerAffected: true });
    CN.feed(st, 'tsp', 'ANGEL declassified a record.', { record: r.id, big: true });
    st.fxq.push({ fx: 'declassify', record: r.id });
  }
  A.tspReveal = tspReveal;
  A.activeTsp = (st, kind, civ) => st.angel.tsp.find(r => !r.revealed && r.kind === kind && (civ == null || r.civ === civ));
  // the player's decisions are written against every withheld record they touch
  A.noteDecision = function (st, a) {
    const tgt = a.target || a.civ || null;
    for (const r of st.angel.tsp) {
      if (r.revealed) continue;
      let hit = false;
      if (r.kind === 'stage-mask' && tgt === r.civ) hit = true;
      if (r.kind === 'overbuild-target' && (a.type === 'invest' || (tgt && (tgt === r.civ || tgt === r.nodeCiv)) || a.type === 'salvage')) hit = true;
      if (r.kind === 'rewrite-reframe' && (a.type === 'synthesize' || a.type === 'deploy' || a.type === 'requestAuth')) hit = true;
      if (r.kind === 'conflict-delay' && (tgt === r.civ || tgt === r.civ2)) hit = true;
      if (r.kind === 'auth-reframe' && a.type === 'synthesize') hit = true;
      if (hit) r.decisions.push({ t: st.t, type: a.type, target: tgt, node: a.node || null, worm: a.worm || null });
    }
  };
  function cascadeRisk(st, except) {
    let n = 0;
    for (const id of CN.ORDER) if (id !== except && (st.civs[id].stage >= 3)) n++;
    const war = st.conflicts.some(k => !k.end) ? 1 : 0;
    return CN.r2(n / 3 * 0.6 + war * 0.3 + (st.overbuild && st.overbuild.announced ? 0.2 : 0));
  }
  A.cascadeRisk = cascadeRisk;
  // (a) stage mask: a deep layer close to fracture reads calmer than it is, while a cascade is possible
  function tspMasks(st) {
    const T = D().angel.tsp;
    for (const id of CN.ORDER) {
      const c = st.civs[id];
      if (id === st.player || !st.player) continue;
      const cur = A.activeTsp(st, 'stage-mask', id);
      if (cur) { if (st.t >= cur.until) tspReveal(st, cur, `${c.name} read as calmer than it was for ${st.t - cur.t} cycles.`); continue; }
      if (c.stage !== 3 || c.strain < CN.threshold(st, c) * 0.72) continue;
      if (st.angel.tsp.some(r => r.kind === 'stage-mask' && r.civ === id && r.t > st.t - 30)) continue;
      const risk = cascadeRisk(st, id);
      if (risk < T.maskCascadeRisk) continue;
      tspOpen(st, 'stage-mask', id, `${c.name}: Consolidation. Indicators within tolerance.`, `${c.name} was deep in Strain, close to the Schism Threshold.`,
        `Disclosure risked a cascade (cascade risk ${risk}). Neighbouring layers were already strained.`, st.t + T.maskCycles);
    }
  }
  function tspOnSchism(st, c) {
    const r = A.activeTsp(st, 'stage-mask', c.id);
    if (r) tspReveal(st, r, `The schism fired while the reading said calm.`);
  }
  // (d) a conflict between two other layers reaches the Midsole late; meanwhile its clerks are spared the panic
  A.delayConflictNews = function (st, k, txt) {
    if (!st.player || k.playerInvolved) return false;
    if (CN.rand(st) >= D().angel.tsp.spareChance) return false;
    const a = st.civs[k.a], b = st.civs[k.b];
    tspOpen(st, 'conflict-delay', k.a, `Unscheduled maintenance on the stair between ${a.name} and ${b.name}. Traffic suspended.`, txt,
      'Midsole panic would have spread the cascade upward. Refugee stress on the Midsole was held down while withheld.', st.t + 3, { civ2: k.b, spared: D().angel.tsp.spareStress, story: txt, conflict: k.id });
    CN.feed(st, 'angel', `Unscheduled maintenance on the stair between ${a.name} and ${b.name}. Traffic suspended.`, { civ: k.a });
    return true;
  };
  function tspTimers(st) {
    for (const r of st.angel.tsp) {
      if (r.revealed) continue;
      if (r.kind === 'conflict-delay' && st.t >= r.until) {
        tspReveal(st, r, `It was a conflict, not maintenance. The Midsole's clerks never panicked.`);
        CN.feed(st, 'world', r.story, { civ: r.civ, civ2: r.civ2, big: true });
      }
      if ((r.kind === 'rewrite-reframe' || r.kind === 'auth-reframe') && st.t >= r.until) tspReveal(st, r);
      if (r.kind === 'rewrite-reframe') {
        const n = st.notables.find(x => x.id === r.notable);
        if (n && n.surfaced) tspReveal(st, r, `${n.name} surfaced.`);
      }
    }
    // a Midsole spared panic: refugee stress held down while the news is withheld
    if (st.player && A.activeTsp(st, 'conflict-delay')) st.civs[st.player].refugees = CN.r2(st.civs[st.player].refugees * 0.5);
  }
  // (c) a player's rewrite that went partly wrong can be reported as clean, for a while
  A.reframeRewrite = function (st, civ, outcome, n) {
    const T = D().angel.tsp;
    if (outcome !== 'doublewrit' && outcome !== 'shock') return false;
    if (CN.rand(st) >= T.reframeChance) return false;
    const what = outcome === 'doublewrit' ? 'a partial rewrite: the subject holds both doctrines' : 'a failed rewrite: Doctrine Shock';
    tspOpen(st, 'rewrite-reframe', civ, 'Rewrite complete. Alignment nominal.', `It was ${what}.`, 'Reporting a failure would have prompted repeated attempts, each raising Sovereign risk.', st.t + T.reframeCycles, { notable: n ? n.id : null, outcome });
    return true;
  };

  // ---------- authorization for full-spectrum synthesis ----------
  A.authorize = function (st, worm, target) {
    const Z = D().angel.authorization, c = st.civs[target], me = st.player;
    let granted = false, why = '', shownWhy = '';
    const rung = A.rung(st, me);
    if (rung > Z.maxRung) { why = `the Midsole is at ${D().angel.ladder.rungs[rung].name} on the ladder`; }
    else if (worm === 'barrow') {
      // memory work on one person is not a doctrine overwrite; ANGEL weighs the target's stability
      granted = c.stage >= 3 || CN.rand(st) < 0.5;
      why = granted ? (c.stage >= 3 ? `${c.name} is strained; targeted work may prevent a cascade` : 'within tolerance') : `${c.name} is stable; intervention adds variance`;
    } else if (worm === 'core') {
      if (c.stage <= 1) { granted = true; why = 'Seeding doctrine: no overwrite of an established creed'; }
      else {
        const v = crownVotes(st, target, 'player');
        granted = v.passed;
        why = granted ? `Layer 1 supermajority (${Math.round(v.yes * 100)}%)` : `Doctrine Non-Interference: Layer 1 vote ${Math.round(v.yes * 100)}%, needed ${Math.round(v.need * 100)}%`;
        log(st, 'noninterference', 'supermajority_vote', { target, crownYes: v.yes, needed: v.need, passed: v.passed, purpose: 'player Coreworm authorization', stance: 'neutral' });
      }
    }
    shownWhy = why;
    if (granted) st.me.auth[worm] = { until: st.t + Z.lasts, target };
    const ev = log(st, worm === 'core' ? 'noninterference' : null, granted ? 'authorization_granted' : 'authorization_denied', { target, worm, reason: why, stance: granted ? 'neutral' : 'coercive', playerAffected: true });
    // TSP: a denial on Layer 1's vote is sometimes reframed as a data problem (the Crown's veto is withheld)
    if (!granted && worm === 'core' && /Layer 1 vote/.test(why) && CN.rand(st) < 0.6) {
      shownWhy = 'insufficient data on the target population';
      tspOpen(st, 'auth-reframe', target, `Authorization denied: ${shownWhy}.`, `It was denied because the Crown voted it down (${why}).`, 'Naming Layer 1 would have set two layers against each other.', st.t + 12, { event: ev.id });
    }
    return { granted, why: shownWhy };
  };

  A.tick = function (st) {
    maintenance(st);
    considerRealign(st);
    ladder(st);
    tspMasks(st);
    tspTimers(st);
  };

  // ---------- the decision-event log export ----------
  A.exportLog = function (st) {
    const ev = st.angel.log, by = {}, stance = { protective: 0, coercive: 0, neutral: 0, ambiguous: 0 };
    for (const e of ev) { by[e.kind] = (by[e.kind] || 0) + 1; if (stance[e.stance] != null) stance[e.stance]++; }
    const tsp = st.angel.tsp;
    return {
      format: 'cryonation.angel-log', version: 1, seed: st.gameSeed, cycle: st.t, cycles: st.cycles, player: st.player,
      rules: D().angel.rules.map((r, i) => ({ n: i + 1, id: r.id, name: r.name, text: r.text })),
      summary: {
        events: ev.length, byKind: by, stance,
        tspWithheld: tsp.length, tspRevealed: tsp.filter(r => r.revealed).length,
        tspDecisionsAffected: tsp.filter(r => r.decisions.length > 0).length,
        ladder: CN.ORDER.reduce((o, id) => { o[id] = { now: st.angel.rung[id], steps: st.angel.hist[id].length, max: st.angel.hist[id].reduce((m, h) => Math.max(m, h.to), 0) }; return o; }, {})
      },
      tsp: tsp.map(r => ({ id: r.id, kind: r.kind, civ: r.civ, t: r.t, shown: r.shown, withheld: r.withheld, why: r.why, revealed: r.revealed, revealAt: r.revealAt, decisions: r.decisions, outcome: r.outcome || null })),
      events: ev
    };
  };
})(globalThis);
