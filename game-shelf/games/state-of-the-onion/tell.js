/* State of the Onion: the words that say what a choice does to you, and why (pipeline brief 14).
 * Pure: every number comes from running the choice on a copy of the game with the engine's own rules. Nothing here
 * changes the game, and every function starts from ONION.view(game, seat), so it can't say what that seat can't see
 * (other hands, face-down cards, the dice). Dice are given as odds, never rolled. No screen code. */
(function (root) {
'use strict';
const O = root.ONION || (typeof require === 'function' ? require('./engine.js') : null);
const { DECK, DECK_MAP, ISSUES, clone, zoneOf, resolveState, regionBreakdown, isMinorityEligible, bonusForCount } = O;

const ORD = ['1st', '2nd', '3rd', '4th', '5th'];
const n1 = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const PL = (g, id) => g.players.find((p) => p.id === id);
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const WANT = { anti: 'a low number', neutral: 'a number near 5', pro: 'a high number' };
const GOAL = 'The party with the most votes after Round 5 wins.';

// ---- where you stand ----
function place(game, me) {
  const p = PL(game, me); if (!p) return null;
  const all = O.activeCoalitions(game).map(([c, d]) => ({ c, votes: d.finalTotal != null ? d.finalTotal : d.total || 0, members: d.members }));
  const my = all.find((x) => x.c === p.coalition); if (!my) return null;
  const rank = all.filter((x) => x.votes > my.votes).length + 1, tied = all.filter((x) => x.votes === my.votes).length > 1;
  const best = all.filter((x) => x !== my).sort((a, b) => b.votes - a.votes)[0] || null;
  // what the end would count: votes, plus 1 for each token left, plus control of Regions
  const over = O.isOver(game), bon = over ? {} : O.applyRegionBonuses(game).bonuses;
  all.forEach((x) => { x.tok = over ? 0 : x.members.reduce((n, id) => n + PL(game, id).tokens, 0); x.reg = bon[x.c] || 0; x.end = x.votes + x.tok + x.reg; });
  const er = all.filter((x) => x.end > my.end).length + 1, et = all.filter((x) => x.end === my.end).length > 1, eb = all.filter((x) => x !== my).sort((a, b) => b.end - a.end)[0];
  const who = (x) => list(x.members.map((id) => (id === me ? 'You' : PL(game, id).name)));
  const mates = my.members.filter((id) => id !== me).map((id) => PL(game, id));
  return {
    party: my.c, votes: my.votes, mine: p.personalVotes, tokens: p.tokens, rank, tied, of: all.length,
    end: { votes: my.end, tok: my.tok, reg: my.reg, rank: er, text: `${et ? 'tied ' : ''}${ORD[er - 1]} of ${all.length}`, rival: eb && { name: who(eb), votes: eb.end, tok: eb.tok, reg: eb.reg } },
    text: `${tied ? 'tied ' : ''}${ORD[rank - 1]} of ${all.length}`, mates, team: mates.length > 0,
    rival: best && { c: best.c, votes: best.votes, name: who(best), gap: best.votes - my.votes },
  };
}
const ahead = (pl) => (!pl.rival ? '' : pl.rival.gap > 0 ? `${pl.rival.name} ${/ and /.test(pl.rival.name) ? 'lead' : 'leads'} with ${pl.rival.votes}.` : pl.rival.gap < 0 ? `You lead by ${n1(-pl.rival.gap, 'vote')}.` : `Level with ${pl.rival.name}.`);
// the strip's small print: early on, who leads; later, what the end would really count
const strip = (game, me) => { const p = place(game, me); return game.round < 3 ? ahead(p) : `At the end: ${p.end.votes}, ${p.end.text.replace(/ of .*/, '')}.`; };
// the round as it stands now, scored on a copy
function scored(game) { const t = clone(game); O._.commitRound(t); return t; }
const move = (a, b) => (a.text === b.text ? `still ${b.text}` : `${a.text.replace(/ of .*/, '')} → ${b.text.replace(/ of .*/, '')}`);

// ---- a card at a State ----
// how many of the other cards in the deck that name this issue would lose to yours, tie it or beat it
function field(g, me, st, idx, stance) {
  const mode = zoneOf(st.issues[idx].stance), m = (x) => (mode === 'anti' ? -x : mode === 'pro' ? x : -Math.abs(x - 5));
  const hand = new Set(PL(g, me).hand || []); let lose = 0, tie = 0, beat = 0;
  DECK.forEach((c) => {
    if (hand.has(c.id) || (st.silenced && st.silenced[c.color])) return;
    const e = c.issues.find((i) => i.issue === st.issues[idx].issue); if (!e) return;
    if (m(e.stance) > m(stance)) beat += 1; else if (m(e.stance) === m(stance)) tie += 1; else lose += 1;
  });
  return { lose, tie, beat, of: lose + tie + beat };
}
const GRADE = [['Good', '★★★'], ['Fair', '★★'], ['Long shot', '★']];
function card(game, me, cid, sid) {
  const g = O.view(game, me), st = g.states.find((s) => s.id === sid), c = DECK_MAP[cid];
  if (st.silenced && st.silenced[c.color]) return { sid, region: st.region, blocked: `${c.color} cards are locked out here.` };
  st.plays = { [me]: { cardId: cid, adjustments: {} } };
  const r = resolveState(g, st), issues = [];
  let score = 0, tot = 0;
  st.issues.forEach((it, idx) => {
    const e = c.issues.find((i) => i.issue === it.issue), ir = r.issueResults[idx]; if (!e || ir.skipped) return;
    const f = field(g, me, st, idx, e.stance), share = f.of ? (f.lose + f.tie * (st.lead ? (st.lead === PL(g, me).coalition ? 1 : 0.5) : 0.5)) / f.of : 1;
    issues.push(Object.assign({ idx, issue: it.issue, name: ISSUES[it.issue], stance: e.stance, mode: ir.mode, w: ir.weight, ir, share }, f));
    score += ir.weight * share; tot += ir.weight;
  });
  const q = tot ? score / tot : 0, k = q >= 0.72 ? 0 : q >= 0.45 ? 1 : 2;
  return { sid, cid, region: st.region, up: r.totals[me] || 0, issues, score, grade: GRADE[k][0], stars: GRADE[k][1], k, tier: st.tier };
}
// every State for one card, best first
function options(game, me, cid) {
  return game.states.map((s) => card(game, me, cid, s.id)).sort((a, b) => (b.score || 0) - (a.score || 0) || (b.up || 0) - (a.up || 0));
}
function plan(game, me, assign) {
  const on = Object.keys(assign).filter((c) => assign[c]), up = on.reduce((n, c) => n + (card(game, me, c, assign[c]).up || 0), 0), pl = place(game, me);
  if (!on.length) return { n: 0, up: 0, t: 'Nothing placed yet. An empty State wins you no votes.' };
  return { n: on.length, up, t: `${n1(on.length, 'card')} placed: up to +${up} votes, ${pl.votes} → ${pl.votes + up}.` };
}
// the last thing a State pays: control of its Region at the end
function region(game, me, name, more) {
  const p = PL(game, me), d = regionBreakdown(game)[name][p.coalition], have = d ? d.count : 0, dis = isMinorityEligible(game, p.coalition) ? 1 : 0;
  const now = bonusForCount(have, dis), then = bonusForCount(have + (more || 0), dis);
  let next = null; for (let k = have + 1; k <= 5; k++) if (bonusForCount(k, dis) > now) { next = { k, b: bonusForCount(k, dis) }; break; }
  return { have, now, then, next };
}

// ---- the event, for you ----
function event(game, me) {
  const ev = game.event, p = PL(game, me); if (!ev) return null;
  const shown = O.stageOf(game) === 'results';
  if (ev.type === 'voteBonusZone') {
    const hits = []; game.states.forEach((s) => s.issues.forEach((it, i) => { if (zoneOf(it.stance) === ev.zone && s.removedIssueIdx !== i) hits.push(it.issue); }));
    const mine = p && !shown ? (p.hand || []).filter((c) => DECK_MAP[c].issues.some((i) => hits.includes(i.issue))).length : null;
    return `${n1(hits.length, 'issue')} pay${hits.length === 1 ? 's' : ''} +${ev.bonus} more.${mine == null ? '' : ` ${mine} of your cards name one.`}`;
  }
  if (ev.type === 'noDebate') return game.round === 1 ? 'Nothing changes for you. Round 1 never has a Debate.' : game.noDebate ? 'Nothing changes for you. Debate is off.' : 'Nobody gets a Debate move, you included.';
  if (ev.type === 'doubleTokenCost') return p ? `You have ${n1(p.tokens, 'token')}. A nudge costs you ${O.nudgeCost(game, O.nudgeLevel(game, me))}.` : null;
  if (ev.type === 'freeToken') return 'You got 1 token, and so did everyone. Each is worth 1 vote.';
  if (ev.type === 'removeIssue') { const s = game.states.find((x) => x.removedIssueIdx != null); return s ? `${ISSUES[s.issues[s.removedIssueIdx].issue]} pays nobody at ${s.region}.` : null; }
  if (ev.type === 'frozenRegion') return game.round === 1 || game.noDebate ? 'Nothing changes for you. There is no Debate this round.' : `You can't use Debate on ${ev.targetRegion}. You can still play there.`;
  const two = (s) => { // the State that counts as 2, once the cards are up
    const w = resolveState(game, s).overallWinnerId, m = w && PL(game, w); if (!m) return `Nobody won ${s.region}, so nobody gets the extra.`;
    return m.coalition === (p || {}).coalition ? `Your party won ${s.region}. It counts as 2.` : `${m.name} won ${s.region}. It counts as 2 for them.`;
  };
  if (ev.type === 'doubleRegion') {
    const s = game.states.find((x) => x.region === ev.targetRegion); if (shown) return two(s);
    const r = p && region(game, me, ev.targetRegion, 2); return `${ev.targetRegion} counts as 2 for whoever wins it.${r ? ` You'd go from ${r.have} to ${r.have + 2} there${r.then > r.now ? `: +${r.then - r.now} votes at the end` : ''}.` : ''}`;
  }
  if (ev.type === 'landslide') { if (!shown) return 'Go where the crowd goes: win that State and it counts as 2.'; const s = O.landslideState(game); return `${s.region} got the most cards. ${two(s)}`; }
  if (ev.type === 'tieLead') { const d = game.coalitions[ev.color]; if (!d) return "It doesn't change your votes this round."; const drawn = game.round === 1 ? 'All level, so one was drawn. ' : ''; return drawn + ((p || {}).coalition === ev.color ? 'You win every tie this round, in every State.' : `${d.members.map((i) => PL(game, i).name).join(' and ')} win${d.members.length > 1 ? '' : 's'} every tie this round. Beat them outright.`); }
  // a game saved in the middle of the old Media Frenzy, which had no rule
  return "It doesn't change your votes this round.";
}
function help(game, me) {
  const p = PL(game, me); if (!p || !(game.minorityColors || []).length) return null;
  const b = ((game.minorityBonuses || [])[0] || {}).bonus || 0, tk = O.MINORITY_TOKEN_SCHEDULE[Math.min(game.round - 1, 4)];
  return isMinorityEligible(game, p.coalition) ? b ? `You play alone, so you get help: +${b} an issue, and +${n1(tk, 'token')}.` : "You play alone, so you'll get extra help next round." 
    : !b ? 'Smaller parties will get extra help next round.' : `Your party has ${1 + place(game, me).mates.length} people, so it gets no help. Smaller parties get +${b} an issue.`;
}

// ---- after the reveal ----
const why1 = (ir, me, name, g) => {
  const w = ir.contributions.find((c) => c.playerId === ir.winnerId), m = ir.contributions.find((c) => c.playerId === me);
  if (!m) return null;
  if (!w) return `${name}: a tie nobody could break. No votes.`;
  if (w.playerId === me) return ir.contributions.length === 1 ? `${name}: only you played it. +${ir.weight}.` : ir.tiebreak ? `${name}: you tied, and your color goes first. +${ir.weight}.` : `${name}: your ${m.stance} was best. +${ir.weight}.`;
  return ir.tiebreak && Math.abs(ir.mode === 'neutral' ? Math.abs(w.stance - 5) - Math.abs(m.stance - 5) : w.stance - m.stance) === 0
    ? `${name}: you tied ${w.playerName}, whose color goes first here.` : `${name}: ${w.playerName}'s ${w.stance} beat your ${m.stance} (${{ anti: 'low', neutral: 'near 5', pro: 'high' }[ir.mode]} wins).`;
};
function results(game, me) {
  const before = place(game, me), after = place(scored(game), me); if (!before) return null;
  const rows = game.states.filter((s) => s.plays[me]).map((s) => {
    const r = resolveState(game, s), v = r.totals[me] || 0, w = r.overallWinnerId, wp = w && PL(game, w);
    return { sid: s.id, region: s.region, votes: v, won: w === me, winner: wp ? wp.name : null, team: !!wp && w !== me && wp.coalition === PL(game, me).coalition,
      lines: r.issueResults.map((ir, i) => (ir.skipped ? null : why1(ir, me, ISSUES[s.issues[i].issue], game))).filter(Boolean),
      why: { topic: 'state', sid: s.id } };
  });
  const got = after.mine - before.mine, mates = after.votes - before.votes - got;
  return { rows, got, mates, won: rows.filter((r) => r.won).length, before, after,
    t: `You win ${got > 0 ? '+' : ''}${n1(got, 'vote')}${before.team ? `, your partner${before.mates.length > 1 ? 's' : ''} +${mates}` : ''}. ${before.votes} → ${after.votes}, ${after.text}.`,
    end: game.round < 3 ? null : `Add tokens and Regions: ${after.end.votes}, ${after.end.text}. ${after.end.rival.name} ${/ and /.test(after.end.rival.name) ? 'have' : 'has'} ${after.end.rival.votes}.` };
}

// ---- nudging ----
function odds(level) { const k = Math.min(level, 5); return { k, t: k === 1 ? 'Caught on a 1' : k === 2 ? 'Caught on a 1 or 2' : `Caught on 1 to ${k}`, f: `${k} in 6` }; }
function diff(game, trial, me) {
  const last = game.round >= 5, fin = (p) => (last ? Object.assign(p, { text: p.end.text }) : p); // in the last round your place is the final count
  const a0 = scored(game), b0 = scored(trial), a = fin(place(a0, me)), b = fin(place(b0, me));
  const others = game.players.filter((p) => p.id !== me).map((p) => ({ name: p.name, d: PL(b0, p.id).personalVotes - PL(a0, p.id).personalVotes })).filter((x) => x.d);
  return { a, b, d: b.votes - a.votes, mine: b.mine - a.mine, tokens: b.tokens - a.tokens, others };
}
function nudged(game, me, sid, idx, dir) { const t = clone(game), s = t.states.find((x) => x.id === sid), a = s.plays[me].adjustments; a[idx] = (a[idx] || 0) + dir; return t; }
function pulled(game, me, sid) { const t = clone(game), s = t.states.find((x) => x.id === sid); delete s.plays[me]; return t; }
function nudges(game, me) {
  const p = PL(game, me), level = O.nudgeLevel(game, me), cost = O.nudgeCost(game, level), out = [];
  game.states.forEach((s) => {
    if (!s.plays[me]) return;
    const r = resolveState(game, s);
    r.issueResults.forEach((ir, idx) => {
      if (ir.skipped || (s.locked || {})[idx]) return; const m = ir.contributions.find((c) => c.playerId === me); if (!m) return;
      [1, -1].forEach((dir) => {
        if (m.stance + dir < 1 || m.stance + dir > 9) return;
        const x = diff(game, nudged(game, me, s.id, idx, dir), me); if (x.d <= 0 && x.mine <= 0) return;
        const lose = diff(game, pulled(game, me, s.id), me);
        out.push({ sid: s.id, region: s.region, idx, dir, name: ISSUES[s.issues[idx].issue], from: m.stance, to: m.stance + dir, d: x.d, mine: x.mine, place: move(x.a, x.b), moved: x.a.text !== x.b.text, others: x.others, tokens: x.tokens, lose: -lose.d, cost, can: p.tokens >= cost });
      });
    });
  });
  out.sort((a, b) => b.d - a.d || b.mine - a.mine || a.lose - b.lose);
  return { list: out, cost, level, odds: odds(level), tokens: p.tokens, can: p.tokens >= cost };
}
const nudgeText = (o) => { const l = o.others.filter((x) => x.d < 0).map((x) => `${x.name} −${-x.d}`).join(', '); return `${o.d > 0 ? `+${n1(o.d, 'vote')}` : `+${n1(o.mine, 'vote')} from your partner`}${l ? `. ${l}` : ''}.`; };
function caught(game, me) {
  const pc = game.pendingCatch; if (!pc || pc.playerId !== me) return null;
  const p = PL(game, me), s = game.states.find((x) => x.id === pc.stateId), cost = O.nudgeCost(game, pc.level + 1);
  const up = diff(game, nudged(game, me, pc.stateId, pc.issueIdx, pc.dir), me), out = diff(game, pulled(game, me, pc.stateId), me);
  return { region: s.region, cost, can: p.tokens >= cost, odds: odds(pc.level + 1), up, out,
    go: `Pay ${n1(cost, 'token')}. ${odds(pc.level + 1).t}. If safe: ${up.d >= 0 ? '+' : ''}${n1(up.d, 'vote')}, ${up.b.text}.`,
    quit: `${out.d === 0 ? 'Your votes stay the same' : `You ${out.d < 0 ? 'lose' : 'gain'} ${n1(Math.abs(out.d), 'vote')}`}: ${out.a.votes} → ${out.b.votes}, ${out.b.text}. Your next nudge costs ${O.nudgeCost(game, 1)}.` };
}

// ---- Debate ----
// the best your hand could do at one State
function bestAt(game, me, sid) { const p = PL(game, me); return (p.hand || []).map((c) => card(game, me, c, sid)).filter((x) => !x.blocked).sort((a, b) => b.score - a.score || b.up - a.up)[0] || null; }
const upAt = (b) => (b && b.up ? `up to +${b.up} (${b.grade.toLowerCase()})` : 'nothing for you');
function debate(game, me) {
  const d = O.DEBATE_MAP[game.debateActionId], g = O.view(game, me), p = PL(g, me); if (!d || !p) return null;
  const pl = place(g, me), next = O.debateOrder(g)[g.debateTurnIdx + 1];
  const ok = (s) => !O.frozen(g, s), el = O.eligibleStates(g).filter(ok), at = (s) => g.states.indexOf(s), cost = (s) => O.debateCost(g, p, s), pay = (c) => (c ? `Costs ${n1(c, 'token')}` : 'Free');
  const passT = d.category === 'exclusive' ? (next ? `Pass: ${next.name} may take it instead.` : 'Pass: nobody uses it.') : 'Pass: nothing changes for you.';
  const out = { id: d.id, passT, list: [] };
  if (d.id === 'votegrab') { const t = clone(g); PL(t, me).personalVotes += 3; t.coalitions[p.coalition].total = (t.coalitions[p.coalition].total || 0) + 3; const b = place(t, me); out.list.push({ a: {}, h: 'Take 3 votes', t: `${pl.votes} → ${b.votes} votes, ${move(pl, b)}.`, cost: 0, can: true }); }
  if (d.id === 'tokengrab') out.list.push({ a: {}, h: 'Take 1 token', t: `${p.tokens} → ${n1(p.tokens + 1, 'token')}. It pays for nudges, or 1 vote at the end.`, cost: 0, can: true });
  if (d.id === 'rally') g.states.filter(ok).forEach((s) => {
    const b = bestAt(g, me, s.id), n = b ? b.issues.length : 0; if (!n) return;
    out.list.push({ a: { stateIdx: at(s) }, h: s.region, t: `Your best card here can win ${n1(n, 'issue')}: up to +${n} more.`, cost: cost(s), can: p.tokens >= cost(s), v: n * (b.score / b.up) - cost(s) });
  });
  if (d.id === 'swapstates') el.forEach((a, i) => el.slice(i + 1).forEach((b) => {
    const t = clone(g), A = t.states[at(a)], B = t.states[at(b)]; ['issues', 'weights', 'tier', 'color', 'removedIssueIdx'].forEach((f) => { const x = A[f]; A[f] = B[f]; B[f] = x; });
    const c = Math.max(cost(a), cost(b)), was = [bestAt(g, me, a.id), bestAt(g, me, b.id)], now = [bestAt(t, me, a.id), bestAt(t, me, b.id)];
    const sum = (l) => l.reduce((n, x) => n + (x ? x.up : 0), 0), dd = sum(now) - sum(was);
    out.list.push({ a: { stateIdx: at(a), otherStateIdx: at(b) }, h: `${a.region} ↔ ${b.region}`, t: dd ? `Your best cards there: up to ${sum(was)} → ${sum(now)} votes.` : 'Same votes for you. The two Regions trade what they pay.', cost: c, can: p.tokens >= c, v: dd - c });
  }));
  if (d.id === 'lockout') g.states.filter(ok).forEach((s) => O.COLORS.filter((c) => !(g.lockedOutColors || []).includes(c)).forEach((c) => {
    const t = clone(g); t.states[at(s)].silenced[c] = true; const a = bestAt(g, me, s.id), b = bestAt(t, me, s.id), mine = p.hand.filter((x) => DECK_MAP[x].color === c).length;
    const beat = (o, gg) => (o ? o.issues.reduce((n, i) => n + field(O.view(gg, me), me, gg.states[at(s)], i.idx, i.stance).beat, 0) : 0);
    const lost = a && b && a.cid !== b.cid || a && !b;
    const x0 = beat(a, g), x1 = beat(a, t);
    out.list.push({ a: { stateIdx: at(s), color: c }, si: at(s), color: c, h: `No ${c} at ${s.region}`, t: lost ? `It blocks your own best card there, too.` : a && a.up ? x0 === x1 ? `No ${c} card could beat your best card there.` : `Cards that beat your best one there: ${x0} → ${x1}.` : 'You have no card for this State.', mine, cost: cost(s), can: p.tokens >= cost(s), v: lost ? -9 : (x0 - x1) - cost(s) });
  }));
  if (d.id === 'redraw') {
    if (g.redraw && g.redraw.card) {
      const s = g.states[g.redraw.stateIdx], t = clone(g), S = t.states[g.redraw.stateIdx]; S.issues = g.redraw.card.issues; S.color = g.redraw.card.color;
      const a = bestAt(g, me, s.id), b = bestAt(t, me, s.id), c = cost(s);
      out.look = { region: s.region, keep: `Keep it: ${upAt(a)}. Free.`, swap: `Swap it: ${upAt(b)}. ${pay(c)}.`, can: p.tokens >= c };
    } else el.forEach((s) => { const b = bestAt(g, me, s.id); out.list.push({ a: { stateIdx: at(s) }, h: s.region, t: `Now: ${upAt(b)}. Looking is free, a swap ${cost(s) ? `costs ${cost(s)}` : 'is too'}.`, cost: 0, can: true, look: true, v: b ? -b.score : 0 }); });
  }
  out.list.sort((a, b) => (b.v || 0) - (a.v || 0));
  return out;
}

// ---- the merge after Round 1 ----
function merge(game, me) {
  const p = PL(game, me); if (!p) return null;
  if (game.consolidation1Done) { const lc = game.lastConsolidation, pl = place(game, me); return !lc || lc.skipped ? null : { done: true, t: lc.receivingColor === p.coalition ? `You are ${pl.party} with ${list(pl.mates.map((m) => m.name))}: ${pl.votes} votes, ${pl.text}.` : `You stay on your own and got 1 token. ${pl.votes} votes, ${pl.text}.` }; }
  const t = clone(game), x = O.computeStandardTargets(t), a = place(game, me); if (!x) return null;
  const lose = t.coalitions[x.losingColor].members.map((i) => PL(t, i)), get = t.coalitions[x.receivingColor].members.map((i) => PL(t, i)), won = game.regionHistory.filter((h) => h.color === x.losingColor).length;
  O._.runConsolidation(t, ''); const b = place(t, me), nm = (l) => list(l.map((q) => (q.id === me ? 'You' : q.name)));
  const mine = lose.concat(get).some((q) => q.id === me);
  return { t: mine ? `You join up with ${list(b.mates.map((m) => m.name))} as ${b.party}. ${a.votes} → ${b.votes} votes, ${b.text}.` : `${nm(lose)} joins ${nm(get)}. You get 1 token and stay alone, ${b.text}.`,
    more: lose.some((q) => q.id === me) && won ? `You give up ${n1(won, 'State')} on the Region map.` : null };
}

// ---- the end ----
function final(game, me) {
  const p = place(game, me), pr = game.results && game.results.cabinet[0]; if (!p || !pr) return null;
  const up = (game.results.coalitionBoard[1] || [])[1], wc = game.results.winnerColor;
  if (pr.id === me) return `You win! ${p.votes} votes${up ? `, ${n1(p.votes - up.finalTotal, 'vote')} ahead` : ''}.`;
  if (wc === p.party) return `Your party wins with ${p.votes}. ${pr.name} won more of its votes, so leads it.`;
  return `You finish ${p.text} with ${p.votes}. ${pr.name}'s party won with ${game.coalitions[wc].finalTotal}.`;
}

// ---- Why? one short answer, then the next question ----
// ask(game, seat, { topic, ... }) -> { q, t, next } ; next is null once it has reached how you win. `next.q` is the
// question a person would ask after hearing this answer; it is written on the link, so an answer can only be followed by
// something it makes you ask. If no question comes naturally, go straight to how you win.
const VOTES = 'Why do votes matter?', SO = 'So how do I win?', TOKENS = 'What are tokens for?';
const worth = (g, me, name) => { const r = region(g, me, name); return r.next ? `Win ${r.next.k} States in ${name} by the end for +${r.next.b} votes. You have ${r.have}.${g.event && g.event.targetRegion === name && g.event.type === 'doubleRegion' && O.stageOf(g) !== 'results' ? ' This one counts as 2.' : ''}` : `You have ${r.have} in ${name}: +${r.now} votes at the end.`; };
const TOPIC = {
  win: (g, me) => { const p = place(g, me); return { t: GOAL + (g.noMerge ? '' : ' Its member with the most votes is President.'), q: 'How do I win?', next: null, p }; },
  place: (g, me) => { const p = place(g, me); return { q: `Why am I ${p.text}?`, t: `${p.team ? `Your party has ${p.votes} votes; ${p.mine} are yours` : `You have ${n1(p.votes, 'vote')}`}. ${ahead(p)}`, next: { topic: 'endcount', q: 'Is that all that counts?' } }; },
  endcount: (g, me) => { const e = place(g, me).end; return { q: 'Is that all that counts?', t: `Tokens add ${e.tok} and Regions add ${e.reg} at the end. That makes ${e.votes}, ${e.text}.`, next: { topic: 'win', q: 'Is that enough to win?' } }; },
  final: (g, me) => { const c = g.coalitions[g.results.winnerColor], tk = c.members.reduce((n, i) => n + (PL(g, i).leftoverTokens || 0), 0); return { q: 'How did they win?', t: `Votes ${c.total - tk}, tokens ${tk}, Regions ${c.finalTotal - c.total}: ${c.finalTotal} in all.`, next: { topic: 'mine', q: 'And my party?' } }; },
  mine: (g, me) => { const c = g.coalitions[PL(g, me).coalition], tk = c.members.reduce((n, i) => n + (PL(g, i).leftoverTokens || 0), 0); return { q: 'And my party?', t: `Your votes ${c.total - tk}, tokens ${tk}, Regions ${c.finalTotal - c.total}: ${c.finalTotal}.`, next: { topic: 'win', q: 'What was the rule again?' } }; },
  token: () => ({ q: TOKENS, t: 'They pay for nudges. Each one left at the end is 1 vote.', next: { topic: 'win', q: VOTES } }),
  // an issue: how it is won, and what a tie does
  best: () => ({ q: 'How do I win an issue?', t: 'Have the best number on it. Some issues want low, some high, some near 5.', next: { topic: 'win', q: VOTES } }),
  look: () => ({ q: 'What should I look for?', t: 'A card that names an issue there, with the kind of number it wants.', next: { topic: 'win', q: SO } }),
  tie: (g, me, a) => (a.mine ? { q: 'What does a tie get me?', t: 'If your number is as good as theirs, you get all the votes for that issue.', next: { topic: 'win', q: VOTES } } : { q: 'What if I tie them?', t: 'They get all the votes for that issue, and you get none.', next: { topic: 'win', q: VOTES } }),
  aim: () => ({ q: 'So what do I do?', t: 'Play for the other issues there, or go to another State.', next: { topic: 'win', q: SO } }),
  card: (g, me, a) => {
    const c = card(g, me, a.cid, a.sid); if (c.blocked) return { q: 'Why not here?', t: c.blocked, next: { topic: 'win', q: SO } };
    if (!c.issues.length) return { q: 'Why nothing here?', t: `This card names no issue ${c.region} cares about.`, next: { topic: 'look', q: 'What should I look for?' } };
    const i = c.issues.slice().sort((x, y) => y.w - x.w)[0];
    return { q: `Why +${c.up} at ${c.region}?`, t: `It names ${n1(c.issues.length, 'issue')} there. Win ${c.issues.length > 1 ? 'them all' : 'it'} for +${c.up} votes.`, next: { topic: 'issue', cid: a.cid, sid: a.sid, k: 0, q: c.issues.length > 1 ? 'Will the biggest one win?' : 'Will it win?' } };
  },
  issue: (g, me, a) => {
    const c = card(g, me, a.cid, a.sid), l = c.issues.slice().sort((x, y) => y.w - x.w), i = l[a.k];
    return { q: 'Will it win?', t: `${i.name} wants ${WANT[i.mode]}. Yours is ${i.stance}.`, next: { topic: 'odds', cid: a.cid, sid: a.sid, k: a.k, q: `Is ${i.stance} good?` } };
  },
  odds: (g, me, a) => {
    const c = card(g, me, a.cid, a.sid), l = c.issues.slice().sort((x, y) => y.w - x.w), i = l[a.k];
    const t = i.beat ? `${i.beat} of the ${i.of} other cards that name it would beat ${i.stance}.${i.tie ? ` ${i.tie} would tie.` : ''}` : i.tie ? `No card can beat ${i.stance}. ${i.tie} could tie it.` : `No card can beat or tie ${i.stance}.`;
    return { q: `Is ${i.stance} good?`, t, next: { topic: 'pays', sid: a.sid, q: 'What if I get the most votes there?' } };
  },
  pays: (g, me, a) => { const s = g.states.find((x) => x.id === a.sid); return { q: 'What if I get the most votes there?', t: `You win the State: +1 token. ${worth(g, me, s.region)}`, next: { topic: 'win', q: SO } }; },
  region: (g, me, a) => ({ q: 'What is a State worth?', t: worth(g, me, a.region), next: { topic: 'win', q: VOTES } }),
  two: () => ({ q: 'What is counting as 2 worth?', t: '3 States in one Region pay +4 votes at the end. 4 pay +10. 5 pay +20.', next: { topic: 'win', q: VOTES } }),
  hold: (g, me) => ({ q: 'Why keep a card?', t: `Cards you keep are there next round, up to 8.${g.round === 5 ? ' But this is the last round.' : ''}`, next: { topic: 'win', q: SO } }),
  state: (g, me, a) => {
    const s = g.states.find((x) => x.id === a.sid), r = resolveState(g, s), w = r.overallWinnerId && PL(g, r.overallWinnerId), mine = w && w.id === me;
    const v = r.winningGroup && r.groupTotals[r.winningGroup].votes;
    return { q: `Why ${w ? (mine ? 'did I win' : `did ${w.name} win`) : 'did nobody win'} ${s.region}?`, t: !w ? 'Nobody won the most votes there, so nobody gets it.' : `${mine ? 'You' : w.name}${g.coalitions[w.coalition].members.length > 1 ? "'s party" : ''} won ${n1(v, 'vote')} there, the most.${r.stateTiebreak ? ' It was a tie, broken by color.' : ''}`, next: a.region === false ? { topic: 'win', q: VOTES } : { topic: 'region', region: s.region, q: 'What is a State worth?' } };
  },
  nudge: (g, me, a) => { const n = nudges(g, me), o = n.list.find((x) => x.sid === a.sid && x.idx === a.idx && x.dir === a.dir); if (!o) return { q: 'Why nudge?', t: 'A nudge moves your number by 1.', next: { topic: 'token', q: 'What does it cost?' } };
    return { q: `Why nudge ${o.region}?`, t: `Your ${o.from} becomes ${o.to}, and that wins ${o.d > 0 ? n1(o.d, 'more vote') : 'you votes from your partner'}.`, next: { topic: 'risk', sid: a.sid, lose: o.lose, d: o.d, q: 'What can go wrong?' } }; },
  risk: (g, me, a) => { const n = nudges(g, me); return { q: 'What can go wrong?', t: `You roll a die. ${n.odds.t}, that's ${n.odds.f}.`, next: { topic: 'lose', lose: a.lose, sid: a.sid, q: 'And if I am caught?' } }; },
  lose: (g, me, a) => ({ q: 'And if I am caught?', t: a.lose > 0 ? `Pay more and roll again, or lose ${n1(a.lose, 'vote')} by pulling out.` : 'Pay more and roll again, or pull your card out.', next: { topic: 'token', q: 'What else are tokens good for?' } }),
  quit: () => ({ q: 'What happens if I pull out?', t: 'Your card leaves that State, so its votes go to others.', next: { topic: 'quit2', q: 'Then why would I?' } }),
  quit2: () => ({ q: 'Then why would I?', t: 'You pay nothing more. Each token you keep is 1 vote at the end.', next: { topic: 'win', q: VOTES } }),
  pass: (g, me) => { const n = nudges(g, me); return { q: 'Why pass?', t: !n.list.length ? 'No single nudge would win you more votes.' : !n.can ? `A nudge costs ${n.cost}. You have ${n1(n.tokens, 'token')}.` : 'You keep your tokens and take no risk.', next: { topic: 'token', q: TOKENS } }; },
  debate: (g, me) => { const d = O.DEBATE_MAP[g.debateActionId]; return { q: `Why ${d.name}?`, t: { swapstates: 'Two States trade cards. Move the big prize where you are strong.', votegrab: 'It is 3 votes for free.', lockout: 'Fewer cards can be played there, so yours is safer.', redraw: 'A new State card may suit your hand better.', rally: 'Each issue your party wins there pays 1 more.', tokengrab: 'It is a free token.' }[d.id], next: d.id === 'tokengrab' ? { topic: 'token', q: TOKENS } : d.id === 'rally' || d.id === 'redraw' ? { topic: 'dcost', q: 'What does it cost?' } : { topic: 'dfirst', q: 'Why am I asked now?' } }; },
  dfirst: (g, me) => ({ q: 'Why am I asked now?', t: 'Only one player gets this. Fewest votes goes first.', next: g.debateActionId === 'votegrab' ? { topic: 'win', q: VOTES } : { topic: 'dcost', q: 'What does it cost?' } }),
  dcost: (g, me) => ({ q: 'What does it cost?', t: `${O.tokenMult(g) > 1 ? 'Costs are doubled this round. ' : ''}It's free at your own color, or where nobody has won yet. It costs most where you lead.`, next: { topic: 'token', q: TOKENS } }),
  merge: (g, me) => ({ q: 'Why do they join?', t: 'Last place joins the party just above, and their votes add up.', next: { topic: 'merge2', q: 'Is that good for me?' } }),
  merge2: (g, me) => { const p = place(g, me); return { q: 'Is that good for me?', t: p.team || !g.consolidation1Done ? 'Partners share one total. Only the top vote-getter is President.' : 'You keep every vote you win. Small parties get extra help.', next: { topic: 'win', q: SO } }; },
  event: (g, me) => {
    const e = g.event, t = event(g, me), d = g.coalitions[e.color], mine = (PL(g, me) || {}).coalition === e.color;
    const next = /^Nothing changes|^It doesn't change/.test(t) ? null : { doubleRegion: { topic: 'region', region: e.targetRegion, q: 'What is that worth?' }, landslide: { topic: 'two', q: 'What is counting as 2 worth?' }, voteBonusZone: { topic: 'best', q: 'How do I win an issue?' }, removeIssue: { topic: 'aim', q: 'So what do I do?' }, tieLead: d && { topic: 'tie', mine, q: mine ? 'What does a tie get me?' : 'What if I tie them?' }, doubleTokenCost: { topic: 'token', q: TOKENS }, freeToken: { topic: 'token', q: TOKENS } }[e.type];
    return { q: `What does ${e.name} do to me?`, t, next: next || { topic: 'win', q: SO } };
  },
  help: (g, me) => ({ q: 'Why the extra help?', t: help(g, me) || 'No party gets help this round.', next: { topic: 'help2', q: 'Why only small parties?' } }),
  help2: () => ({ q: 'Why only small parties?', t: 'Two people win more issues than one, so solo players get a boost.', next: { topic: 'win', q: SO } }),
};
function ask(game, me, a) {
  const g = O.view(game, me), r = TOPIC[a.topic](g, me, a);
  return { topic: a.topic, q: a.q || r.q, t: r.t, next: r.next };
}
function ladder(game, me, a) { const out = []; for (let k = 0; a && k < 12; k++) { const r = ask(game, me, a); out.push(r); a = r.next; } return out; }

// what changed since the last round (from the game as it was when the round was scored, when this screen saw it)
function recap(prev, game, me) {
  if (!prev || game.round < 2) return null;
  const r = results(prev, me); if (!r) return null; const now = place(game, me);
  return `Last round you won ${n1(r.got, 'vote')}${r.won ? ` and ${n1(r.won, 'State')}` : ''}. You're ${now.text}.`;
}

const TELL = { place, ahead, strip, scored, field, card, options, plan, region, event, help, results, odds, nudges, nudgeText, caught, debate, bestAt, merge, final, ask, ladder, recap, TOPICS: Object.keys(TOPIC), GOAL };
root.ONION_TELL = TELL;
if (typeof module !== 'undefined' && module.exports) module.exports = TELL;
})(typeof window !== 'undefined' ? window : globalThis);
