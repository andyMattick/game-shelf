/* State of the Onion: the CPU candidates (Game Shelf port).
 * The personalities, card scoring and Nudge choices are Andy Mattick's, copied from the original artifact. The port
 * only changed how a bot gives its answer: it returns one JSON action (botAction) instead of changing the game, and
 * its coin flips come from its own stream (a hash of the turn and its seat), never from the game's dice. It decides
 * from ONION.view(g, seat), which has the other hands and face-down plays taken out: bots never peek. */
(function (root) {
'use strict';
const O = root.ONION || (typeof require === 'function' ? require('./engine.js') : null);
const { DECK_MAP, WEIGHTS, zoneOf } = O;

const BOT_NAMES = ["Spud Bot", "Auto-Artichoke", "Radbot", "Cybercelery", "Mecha-Marrow"];

// Bot personalities — fixed per bot NAME, so every game has the same
// recognizable cast rather than 5 identical clones. Three independent
// axes: card-play style, nudge willingness, and debate engagement.
const BOT_PERSONALITIES = {
  "Spud Bot": { style: "region", nudge: "never", debate: "passive", label: "The Farmer — concentrates plays in Regions already building toward a control bonus" },
  "Auto-Artichoke": { style: "balanced", nudge: "aggressive", debate: "passive", label: "The Gambler — nudges any real flip opportunity, high risk tolerance" },
  "Radbot": { style: "balanced", nudge: "light", debate: "active", label: "The Orator — actually engages with Debate instead of passing every round" },
  "Cybercelery": { style: "balanced", nudge: "light", debate: "passive", label: "The Grinder — plain baseline play, no particular specialty" },
  "Mecha-Marrow": { style: "safe", nudge: "never", debate: "passive", label: "The Banker — only commits to clearly strong plays, never risks a nudge" },
};
function botPersonality(name) {
  return BOT_PERSONALITIES[name] || BOT_PERSONALITIES["Cybercelery"];
}

function scoreCardForState(card, state) {
  let score = 0;
  const weights = state.weights || WEIGHTS;
  state.issues.forEach((it, idx) => {
    if (state.removedIssueIdx === idx || state.locked[idx]) return;
    const entry = card.issues.find((ic) => ic.issue === it.issue);
    if (!entry) return;
    const mode = zoneOf(it.stance);
    let goodness;
    if (mode === "anti") goodness = 9 - entry.stance;
    else if (mode === "pro") goodness = entry.stance;
    else goodness = 4 - Math.abs(entry.stance - 5);
    score += goodness * weights[idx];
  });
  return score;
}


// The original's botPlayCards, returning the plan ({ cardId: stateId }) instead of writing it into the game.
function botPlan(g, seatId) {
  const p = g.players.find((pl) => pl.id === seatId);
  const style = botPersonality(p.name).style;
  // "region" style: prefer States in Regions this coalition already has
  // banked wins in, to concentrate toward a control-bonus threshold
  // instead of spreading thin. "safe" style: only ever commit to
  // clearly-strong plays, holding weaker cards for a better round.
  const regionWinCounts = {};
  if (style === "region" && p.coalition) {
    g.regionHistory.forEach((h) => { if (h.color === p.coalition) regionWinCounts[h.region] = (regionWinCounts[h.region] || 0) + 1 + (h.extra || 0); });
    if (g.event?.type === "doubleRegion") regionWinCounts[g.event.targetRegion] = (regionWinCounts[g.event.targetRegion] || 0) + 1; // this one counts as 2
  }
  const pairs = [];
  p.hand.forEach((cid) => {
    g.states.forEach((s) => {
      if (s.silenced?.[DECK_MAP[cid].color]) return;
      let score = scoreCardForState(DECK_MAP[cid], s);
      if (style === "region") score *= 1 + (regionWinCounts[s.region] || 0) * 0.35;
      pairs.push({ cid, sid: s.id, score });
    });
  });
  pairs.sort((a, b) => b.score - a.score);
  const usedCards = new Set();
  const usedStates = new Set();
  const assign = {};
  const minScore = style === "safe" ? 5 : 0;
  // Only play a card if it's actually a decent fit — weak cards are held
  // for next round now that playing is optional.
  pairs.forEach(({ cid, sid, score }) => {
    if (usedCards.has(cid) || usedStates.has(sid) || score <= minScore) return;
    assign[cid] = sid;
    usedCards.add(cid);
    usedStates.add(sid);
  });
  return assign;
}

// the bot's own coin: FNV-1a of what it can see (the turn counter, its seat and why it is asking), never g.rng
function botRand(g, seatId, salt) {
  const s = `${g.v}|${g.round}|${seatId}|${salt}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h / 4294967296;
}

// One action for this seat, or null when it isn't this seat's move.
function botAction(st, seatId) {
  const g = O.view(st, seatId);
  const stage = O.stageOf(g);
  const isChair = seatId === g.chair;
  if (stage === "end") return null;
  if (stage === "consolidation") return isChair ? { t: g.consolidation1Done ? "proceed" : "consolidate" } : null;
  const p = g.players.find((pl) => pl.id === seatId);
  if (!p) return null;
  if (stage === "debate") {
    if (g.debateResolved) return isChair ? { t: "toCardplay" } : null;
    const ord = O.debateOrder(g);
    if (ord[g.debateTurnIdx]?.id !== seatId) return null;
    // CPU turn during Debate. "Active" personalities engage with the 3
    // simple, low-risk actions (Vote Grab, Token Grab, Rally the Base) when
    // they're drawn. The 3 board-altering actions (Swap States, Lock Out,
    // Redraw & Decide) are still a pass for every bot, "active" included.
    const def = O.DEBATE_MAP[g.debateActionId];
    const isActive = botPersonality(p.name).debate === "active";
    if (isActive && def && (def.id === "votegrab" || def.id === "tokengrab")) return { t: "debateAct" };
    if (isActive && def && def.id === "rally") {
      // The original looked for a State the bot had already played at, but Debate comes before Card Play, so there
      // never was one and the bot silently passed. The port rallies where its hand fits best, if it can pay.
      let best = -1, bestScore = 0;
      g.states.forEach((s, i) => {
        if (O.frozen(g, s)) return;
        const sc = Math.max(0, ...p.hand.map((cid) => scoreCardForState(DECK_MAP[cid], s)));
        if (sc > bestScore) { bestScore = sc; best = i; }
      });
      if (best >= 0 && p.tokens >= O.debateCost(g, p, g.states[best]) && O.debateCost(g, p, g.states[best]) <= 1) return { t: "debateAct", stateIdx: best };
    }
    return { t: "debatePass" };
  }
  if (stage === "cardplay") {
    if ((g.submitted || {})[seatId]) return null;
    return { t: "submit", plays: botPlan(g, seatId) };
  }
  // results: the Token Nudge Phase — a real decision, not a blind pass
  const ord = O.nudgeRanking(g);
  const i = g.tokenTurnIdx || 0;
  if (i >= ord.length) return isChair ? { t: "finalize" } : null;
  if (ord[i].id !== seatId) return null;
  if (g.withdrawn && g.withdrawn.playerId === seatId) return { t: "continue" };
  const style = botPersonality(p.name).nudge;
  if (g.pendingCatch) {
    const pc = g.pendingCatch;
    if (pc.playerId !== seatId) return null;
    if (style === "aggressive" && p.tokens >= O.nudgeCost(g, pc.level + 1)) return { t: "doubleDown" };
    return { t: "withdraw" };
  }
  // one nudge per turn for a bot (the original moved the turn on right after it)
  if (g.lastRoll && g.lastRoll.playerId === seatId) return { t: "nudgePass" };
  if (style !== "never") {
    const opportunities = O.findNudgeOpportunities(g, seatId);
    const stateIds = Object.keys(opportunities);
    const willTry = stateIds.length > 0 && (style === "aggressive" || botRand(g, seatId, "try") < 0.5);
    if (willTry) {
      const targetStateId = stateIds[Math.floor(botRand(g, seatId, "where") * stateIds.length)];
      const opp = opportunities[targetStateId][0];
      if (p.tokens >= O.nudgeCost(g, O.nudgeLevel(g, seatId))) return { t: "nudge", stateId: targetStateId, issueIdx: opp.issueIdx, dir: opp.dir };
    }
  }
  return { t: "nudgePass" };
}

const ONION_BOTS = { BOT_NAMES, BOT_PERSONALITIES, botPersonality, scoreCardForState, botPlan, botAction };
root.ONION_BOTS = ONION_BOTS;
if (typeof module !== "undefined" && module.exports) module.exports = ONION_BOTS;
})(typeof window !== "undefined" ? window : globalThis);
