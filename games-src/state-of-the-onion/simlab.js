/* State of the Onion: Sim Mode, the balance lab from Andy's original (Landing > Run Simulations). Headless all-bot
 * games and the same aggregate stats, now on the seeded engine (a run is repeatable from its seed). Unchanged
 * otherwise: the sim skips Debate and Nudges, exactly as the original's runSimGame did. */
(function (root) {
'use strict';
const O = root.ONION, B = root.ONION_BOTS;
const { dealNewGame, startRound, commitRound, finalizeGame, runConsolidation, pushLog } = O._;
const { computeStandardTargets, activeCoalitions, regionBreakdown, bonusForCount, DECK_MAP } = O;
const BOT_NAMES = B.BOT_NAMES;
// the original botPlayCards: the bot's plan, written straight into the sim's game
function botPlayCards(g, seatId) {
  const p = g.players.find((pl) => pl.id === seatId);
  if (!p || g.submitted?.[seatId]) return;
  const assign = B.botPlan(g, seatId);
  p.hand.forEach((cid) => {
    const sid = assign[cid];
    if (!sid) return;
    const gs = g.states.find((x) => x.id === sid);
    gs.plays[seatId] = { cardId: cid, adjustments: {} };
    p.played = [...new Set([...(p.played || []), DECK_MAP[cid].color])];
  });
  p.hand = p.hand.filter((cid) => !assign[cid]);
  g.submitted = { ...(g.submitted || {}), [seatId]: true };
  const n = Object.keys(assign).length;
  pushLog(g, `${p.name} (CPU) locks in plays (${n} card${n === 1 ? "" : "s"}).`);
}
/* ---------------- SIM MODE (headless, all-bot, for balance testing) ---------------- */

// Which of the 4 mutually-exclusive pre-merge buckets (rank1/rank2/rank3/
// coalition) currently holds the vote lead — used to trace how the lead
// moves around across rounds, not just who wins at the very end.
function currentLeaderBucket(g) {
  if (!g.round1Snapshot) return null;
  const totals = Object.entries(g.coalitions).map(([c, d]) => [c, d.total || 0]);
  if (!totals.length) return null;
  const max = Math.max(...totals.map((t) => t[1]));
  const leaders = totals.filter((t) => t[1] === max).map((t) => t[0]);
  if (leaders.length !== 1) return "tied";
  const leaderMembers = g.coalitions[leaders[0]]?.members || [];
  const s = g.round1Snapshot;
  if (leaderMembers.some((pid) => s.rank1Players.includes(pid))) return "rank1";
  if (leaderMembers.some((pid) => s.rank2Players.includes(pid))) return "rank2";
  if (leaderMembers.some((pid) => s.rank3Players.includes(pid))) return "rank3";
  if (leaderMembers.some((pid) => s.mergedPlayers.includes(pid))) return "coalition";
  return null;
}

// Pure Chaos equivalent — same idea, but against the 5-way Round 1 rank
// snapshot instead of the 4-bucket merge snapshot. Returns "rank1".."rank5".
function currentLeaderBucketChaos(g) {
  if (!g.chaosSnapshot) return null;
  const totals = Object.entries(g.coalitions).map(([c, d]) => [c, d.total || 0]);
  if (!totals.length) return null;
  const max = Math.max(...totals.map((t) => t[1]));
  const leaders = totals.filter((t) => t[1] === max).map((t) => t[0]);
  if (leaders.length !== 1) return "tied";
  const leaderId = (g.coalitions[leaders[0]]?.members || [])[0];
  for (let r = 1; r <= 5; r++) {
    if (g.chaosSnapshot[`rank${r}`] === leaderId) return `rank${r}`;
  }
  return null;
}

function runSimGame(noMerge, seed) {
  const players = BOT_NAMES.map((n, i) => ({ id: "sim-" + i, name: n, isBot: true }));
  const g = dealNewGame("SIM", players, false, false, seed);
  g.phase = "round";
  startRound(g);
  g.leaderTrajectory = [];
  let safety = 0;
  while (safety++ < 30) {
    g.stage = "cardplay";
    g.players.forEach((p) => botPlayCards(g, p.id));
    commitRound(g);
    g.tokenTurnIdx = 0;
    g.submitted = {};
    if (!noMerge && g.round === 1 && !g.consolidation1Done) {
      // Snapshot standings right before the merge happens — splits all 5
      // pre-merge solo factions into 4 mutually exclusive, exhaustive
      // buckets (rank 1, rank 2, rank 3, and the pair about to merge),
      // since exactly one merge ever happens and every player belongs to
      // exactly one of these groups for the rest of the game.
      const targets1 = computeStandardTargets(g);
      if (targets1) {
        const mergedColors = [targets1.losingColor, targets1.receivingColor];
        const remaining = activeCoalitions(g).map(([c]) => c).filter((c) => !mergedColors.includes(c));
        const remainingRanked = remaining.map((c) => [c, g.coalitions[c]?.total || 0]).sort((a, b) => b[1] - a[1]);
        g.round1Snapshot = {
          rank1Players: g.coalitions[remainingRanked[0]?.[0]]?.members || [],
          rank2Players: g.coalitions[remainingRanked[1]?.[0]]?.members || [],
          rank3Players: g.coalitions[remainingRanked[2]?.[0]]?.members || [],
          mergedPlayers: mergedColors.flatMap((c) => g.coalitions[c]?.members || []),
        };
      }
      runConsolidation(g, "Consolidation I");
      g.consolidation1Done = true;
    }
    if (noMerge && g.round === 1 && !g.chaosSnapshot) {
      // Pure Chaos comparison: no merge ever happens, so instead just
      // record each of the 5 players' Round 1 finishing rank, to see
      // whether an early lead predicts the eventual winner on its own,
      // with the coalition asymmetry removed entirely from the picture.
      const ranked = [...g.players].sort((a, b) => (b.personalVotes || 0) - (a.personalVotes || 0));
      g.chaosSnapshot = Object.fromEntries(ranked.map((p, i) => [`rank${i + 1}`, p.id]));
    }
    // Record who's leading at the end of THIS round, using whichever
    // snapshot shape applies (merge mode's 4 buckets, or Chaos's 5 ranks).
    if (g.round1Snapshot) g.leaderTrajectory.push(currentLeaderBucket(g));
    else if (g.chaosSnapshot) g.leaderTrajectory.push(currentLeaderBucketChaos(g));
    if (g.round >= 5) {
      finalizeGame(g);
      break;
    } else {
      startRound(g);
    }
  }
  return g;
}

function runSims(n, noMerge, seed) {
  const games = [];
  for (let i = 0; i < n; i++) games.push(runSimGame(noMerge, ((seed >>> 0) + i * 7919) >>> 0));
  const colorWins = {};
  const margins = [];
  const presidentVotes = [];
  const regionTierHits = { 4: 0, 10: 0, 20: 0 };
  const finalFactionCounts = [];
  let soloWins = 0;
  let leaderWins = 0; // winning coalition includes someone who was ever the sole vote leader
  let underdogWins = 0; // winning coalition includes someone who was ever forced to roll up from last place
  let neitherWins = 0; // winner was never a leader AND never rolled up — e.g. joined a leader mid-game without ever leading or losing
  let rank1Wins = 0; // winner was the pre-merge 1st place, still solo
  let rank2Wins = 0; // winner was the pre-merge 2nd place, still solo
  let rank3Wins = 0; // winner was the pre-merge 3rd place, still solo
  let coalitionWins = 0; // winner was the merged pair — mutually exclusive with the three above
  let round1SnapshotCount = 0;
  const chaosRankWins = [0, 0, 0, 0, 0]; // pure Chaos comparison: win count by Round 1 finishing rank
  let chaosSnapshotCount = 0;
  // State-WIN counts (not vote value) per rank/bucket — separates "did
  // this player just get lucky with Big States" from "is this player
  // actually winning more individual State contests than fair share."
  const chaosStateWinsByRank = [0, 0, 0, 0, 0]; // total States won, summed across all games
  const stateWinsByBucket = { rank1: 0, rank2: 0, rank3: 0, coalition: 0 };
  // Leader trajectory: for each round (1-5), how many games had each
  // bucket in the lead at that point — and how many times, on average,
  // the lead actually changed hands over the course of a game.
  const leaderByRound = [{}, {}, {}, {}, {}];
  let totalLeadChanges = 0;
  let trajectoryGames = 0;
  // Four-way breakdown of the winning coalition's finalTotal — exhaustive,
  // non-overlapping: personal (President's own issue votes) + coalition
  // (every other member's issue votes) + tokens (everyone's leftover
  // tokens converted at game end) + region (regional control bonus).
  const breakdown = { personal: [], coalition: [], tokens: [], region: [] };
  games.forEach((g) => {
    if (g.leaderTrajectory && g.leaderTrajectory.length) {
      g.leaderTrajectory.forEach((bucket, i) => {
        if (bucket && leaderByRound[i]) leaderByRound[i][bucket] = (leaderByRound[i][bucket] || 0) + 1;
      });
      let changes = 0;
      for (let i = 1; i < g.leaderTrajectory.length; i++) {
        if (g.leaderTrajectory[i] && g.leaderTrajectory[i - 1] && g.leaderTrajectory[i] !== g.leaderTrajectory[i - 1]) changes += 1;
      }
      totalLeadChanges += changes;
      trajectoryGames += 1;
    }
    if (g.chaosSnapshot && g.results) {
      const winnerId = g.results.cabinet?.[0]?.id;
      for (let r = 1; r <= 5; r++) {
        if (g.chaosSnapshot[`rank${r}`] === winnerId) { chaosRankWins[r - 1] += 1; break; }
      }
      chaosSnapshotCount += 1;
      // Raw State-win COUNT per rank, from the actual regionHistory log —
      // separates "won more States" from "won bigger-value States."
      for (let r = 1; r <= 5; r++) {
        const pid = g.chaosSnapshot[`rank${r}`];
        chaosStateWinsByRank[r - 1] += g.regionHistory.filter((h) => h.playerId === pid).length;
      }
    }
    if (g.round1Snapshot) {
      const s = g.round1Snapshot;
      stateWinsByBucket.rank1 += g.regionHistory.filter((h) => s.rank1Players.includes(h.playerId)).length;
      stateWinsByBucket.rank2 += g.regionHistory.filter((h) => s.rank2Players.includes(h.playerId)).length;
      stateWinsByBucket.rank3 += g.regionHistory.filter((h) => s.rank3Players.includes(h.playerId)).length;
      stateWinsByBucket.coalition += g.regionHistory.filter((h) => s.mergedPlayers.includes(h.playerId)).length;
    }
    if (g.results) {
      const c = g.results.winnerColor;
      colorWins[c] = (colorWins[c] || 0) + 1;
      const board = g.results.coalitionBoard;
      margins.push((board[0]?.[1].finalTotal || 0) - (board[1]?.[1]?.finalTotal || 0));
      presidentVotes.push(g.results.cabinet[0]?.personalVotes || 0);
      if (g.results.soloWinner) soloWins += 1;
      finalFactionCounts.push(Object.values(g.coalitions).filter((d) => d.members.length > 0).length);
      const winningMembers = g.players.filter((p) => p.coalition === c);
      const wasLeader = winningMembers.some((p) => p.everLed);
      const wasUnderdog = winningMembers.some((p) => p.wasLastPlace);
      if (wasLeader) leaderWins += 1;
      if (wasUnderdog) underdogWins += 1;
      if (!wasLeader && !wasUnderdog) neitherWins += 1;

      if (g.round1Snapshot) {
        const winnerIds = new Set(winningMembers.map((p) => p.id));
        const s = g.round1Snapshot;
        if (s.rank1Players.some((pid) => winnerIds.has(pid))) rank1Wins += 1;
        else if (s.rank2Players.some((pid) => winnerIds.has(pid))) rank2Wins += 1;
        else if (s.rank3Players.some((pid) => winnerIds.has(pid))) rank3Wins += 1;
        else if (s.mergedPlayers.some((pid) => winnerIds.has(pid))) coalitionWins += 1;
        round1SnapshotCount += 1;
      }

      const president = g.results.cabinet[0];
      const teammates = g.results.cabinet.slice(1);
      const issueVotes = (m) => (m.personalVotes || 0) - (m.leftoverTokens || 0);
      const presidentIssueVotes = president ? issueVotes(president) : 0;
      const coalitionIssueVotes = teammates.reduce((sum, m) => sum + issueVotes(m), 0);
      const tokenVotes = g.results.cabinet.reduce((sum, m) => sum + (m.leftoverTokens || 0), 0);
      const winnerEntry = board.find(([bc]) => bc === c);
      const regionVotes = winnerEntry ? (winnerEntry[1].finalTotal - winnerEntry[1].total) : 0;
      breakdown.personal.push(presidentIssueVotes);
      breakdown.coalition.push(coalitionIssueVotes);
      breakdown.tokens.push(tokenVotes);
      breakdown.region.push(regionVotes);
    }
    Object.values(regionBreakdown(g)).forEach((region) => {
      Object.values(region).forEach((v) => {
        const b = bonusForCount(v.count);
        if (b > 0) regionTierHits[b] = (regionTierHits[b] || 0) + 1;
      });
    });
  });
  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  return {
    n,
    colorWins,
    avgMargin: avg(margins),
    avgPresidentVotes: avg(presidentVotes),
    regionTierHits,
    soloWinRate: soloWins / n,
    avgFinalFactionCount: avg(finalFactionCounts),
    leaderWinRate: leaderWins / n,
    underdogWinRate: underdogWins / n,
    neitherWinRate: neitherWins / n,
    rank1WinRate: round1SnapshotCount ? rank1Wins / round1SnapshotCount : 0,
    rank2WinRate: round1SnapshotCount ? rank2Wins / round1SnapshotCount : 0,
    rank3WinRate: round1SnapshotCount ? rank3Wins / round1SnapshotCount : 0,
    coalitionWinRate: round1SnapshotCount ? coalitionWins / round1SnapshotCount : 0,
    avgPersonalVotes: avg(breakdown.personal),
    avgCoalitionVotes: avg(breakdown.coalition),
    avgTokenVotes: avg(breakdown.tokens),
    avgRegionVotes: avg(breakdown.region),
    leaderByRound: leaderByRound.map((counts) => {
      const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
      return Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v / total]));
    }),
    avgLeadChanges: trajectoryGames ? totalLeadChanges / trajectoryGames : 0,
    chaosRankWinRates: chaosSnapshotCount ? chaosRankWins.map((w) => w / chaosSnapshotCount) : null,
    avgChaosStateWinsByRank: chaosSnapshotCount ? chaosStateWinsByRank.map((w) => w / chaosSnapshotCount) : null,
    avgStateWinsByBucket: round1SnapshotCount ? {
      rank1: stateWinsByBucket.rank1 / round1SnapshotCount,
      rank2: stateWinsByBucket.rank2 / round1SnapshotCount,
      rank3: stateWinsByBucket.rank3 / round1SnapshotCount,
      coalition: stateWinsByBucket.coalition / round1SnapshotCount,
    } : null,
    noMerge: !!noMerge,
  };
}

root.ONION_SIM = { runSimGame, runSims };
})(typeof window !== "undefined" ? window : globalThis);
