/* State of the Onion: the rules, as a pure engine (Game Shelf port).
 *
 * Everything in this file comes from Andy Mattick's original React artifact (src-original/state-of-the-onion.jsx):
 * the data, the deck, the events, scoring, tiebreaks, consolidation and the final count are copied as they were.
 * What the port changed, and why:
 *  - Randomness: the original called Math.random inside the Chair's transitions. Here every draw comes from a seeded
 *    generator kept in the state (g.rng), so every device, every save and every replay makes the same draws.
 *  - The original changed the shared document inside UI callbacks (mutate). Those bodies now live here as JSON
 *    actions: apply(g, playerId, { t: 'submit', plays }) and so on, each checked before it changes anything.
 *  - Time: the card-play clock is a display only; its start time comes from the action (a.at), never from the rules.
 * No window, document, timers or storage in here: it runs in a browser, in Node and in a bare JS context (Unity).
 */
(function (root) {
'use strict';

// ---- the game's own generator (mulberry32), kept in g.rng ----
function rand(g) {
  let t = (g.rng = (g.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (g, n) => Math.floor(rand(g) * n);
const shuffle = (g, arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = ri(g, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* ---------------- DATA ---------------- */

const ISSUES = {
  1: "Free-Range Kale Rights",
  2: "Onion Layer Lies",
  3: "Tomato Fruit Denial",
  4: "Carrot Curvature Code",
  5: "Ranch Dressing Rights",
  6: "Corn Maze Surveillance",
  7: "Pea Pod Privacy Act",
  8: "Hairy Corn Disclosure",
  9: "Flat Beet Theory",
  10: "Alien Asparagus Act",
};

const REGIONS = [
  "Cornfield Corridor",
  "Beet Belt",
  "Kale Coast",
  "Pepper Flats",
  "Onion Ring District",
];

const COLORS = ["RED", "BLUE", "GREEN", "BLACK", "YELLOW"];
const PARTY_NAMES = {
  RED: "The Radish Union",
  BLUE: "The Blueberry Bloc",
  GREEN: "The Green Sprout Front",
  BLACK: "The Black Truffle Syndicate",
  YELLOW: "The Yellow Squash Alliance",
};
const BASE_HIERARCHY = ["RED", "BLUE", "GREEN", "BLACK", "YELLOW"];
// Rock-paper-scissors style tiebreak cycle. Whichever color a State carries
// becomes the top of the hierarchy for that State, reading around the wheel
// from there — e.g. a GREEN State ties off GREEN > YELLOW > BLACK > BLUE > RED.
const TIE_CYCLE = ["RED", "GREEN", "YELLOW", "BLACK", "BLUE"];
function hierarchyForState(state) {
  const idx = TIE_CYCLE.indexOf(state.color);
  const order = idx < 0 ? TIE_CYCLE : [...TIE_CYCLE.slice(idx), ...TIE_CYCLE.slice(0, idx)];
  // Media Frenzy: one color goes ahead of the State's own tie order everywhere this round
  return state.lead ? [state.lead, ...order.filter((c) => c !== state.lead)] : order;
}

// Vote-value sets for a State's 3 issues, [1st, 2nd, 3rd]. The 1st-place
// issue always carries the single highest weight, but 2nd+3rd combined
// always beat it — so sweeping the "smaller" issues can still take the State.
const WEIGHTS = [3, 2, 2]; // default/fallback set
// Tiered Vote Tally pools — every round mints exactly 1 Big State, plus a
// mix of Medium and Small States (either 3 Medium + 1 Small, or 2 Medium +
// 2 Small, picked at random each round) across the 5 Regions. This
// replaces fully-independent random draws so every round has a clear
// "big prize" to fight over instead of a coin-flip of similar States.
const TIERED_WEIGHT_SETS = {
  // Narrowed from the original small 7-9 / medium 11-13 / big 15-18 spread
  // (totals ranging ~7v to 18v, a ~2.6x swing) — simulation traced a big
  // chunk of "early lead predicts the winner too strongly" directly to
  // this variance: one lucky Big State in Round 1 was worth as much as
  // 2-3 Small States combined. Compressed to roughly 8v-14v (~1.75x) so
  // the Big State is still clearly the round's prize, just not so much
  // that a single early one determines the game on its own.
  small: [[3, 2, 3], [3, 3, 2], [4, 2, 3]],
  medium: [[4, 3, 4], [5, 3, 3], [5, 3, 4]],
  big: [[5, 4, 4], [5, 4, 5], [6, 4, 4]],
};
const mintWeightsForTier = (g, tier) => {
  const pool = TIERED_WEIGHT_SETS[tier] || TIERED_WEIGHT_SETS.medium;
  return pool[ri(g, pool.length)];
};
function assignRoundTiers(g) {
  const wide = rand(g) < 0.5;
  const tiers = wide
    ? ["big", "medium", "medium", "medium", "small"]
    : ["big", "medium", "medium", "small", "small"];
  return shuffle(g, tiers);
}
const TIER_LABEL = { big: "★ BIG STATE", medium: "Medium State", small: "Small State" };
// Region-control bonus tiers — strengthened from the original 2/4/8, since
// simulation showed the old values contributing only ~2% of the winning
// score. Re-tune again after playtesting this new value.
const bonusForCount = (n, discount = 0) => { const eff = n + discount; return eff >= 5 ? 20 : eff >= 4 ? 10 : eff >= 3 ? 4 : 0; };

const RAW_DECK = {
  RED: [
    [1,1,10,3,6,1],[7,4,2,3,1,2],[9,1,8,5,3,3],[4,2,5,6,8,4],
    [3,7,6,5,9,3],[4,6,7,8,10,4],[6,7,10,5,1,9],[8,6,6,8,7,8],
    [10,7,5,7,2,9],[10,6,3,8,6,1],[2,5,9,2,5,9],[8,3,1,4,4,7],
  ],
  BLUE: [
    [7,4,3,7,2,3],[4,6,6,5,7,2],[1,5,10,1,5,6],[5,2,2,4,1,7],
    [2,4,10,8,1,3],[6,9,3,4,4,2],[1,8,5,1,8,5],[4,2,2,7,1,6],
    [7,3,10,7,3,6],[9,8,8,4,2,5],[10,9,7,4,2,5],[6,3,5,8,10,6],
  ],
  GREEN: [
    [7,2,9,7,6,7],[8,8,10,1,5,6],[2,9,8,5,9,2],[2,4,4,8,10,3],
    [1,3,9,4,6,7],[5,5,8,2,1,6],[3,6,4,5,2,1],[2,4,4,7,5,2],
    [7,3,6,3,3,8],[5,4,1,2,4,9],[10,5,3,8,5,1],[3,7,2,6,7,2],
  ],
  BLACK: [
    [1,6,4,3,8,7],[5,4,2,5,9,8],[3,5,6,9,10,4],[9,8,1,6,4,3],
    [6,7,1,2,8,7],[8,1,5,6,9,8],[4,6,10,5,6,5],[9,8,8,3,5,4],
    [8,7,4,3,10,4],[3,2,7,6,10,5],[2,1,9,6,6,5],[10,7,1,2,5,4],
  ],
  YELLOW: [
    [7,8,4,3,2,3],[3,2,6,9,5,4],[2,1,4,5,3,8],[6,6,1,2,4,7],
    [5,7,3,6,7,3],[4,5,7,8,3,4],[1,4,3,5,8,9],[6,6,2,3,9,8],
    [5,7,10,7,3,2],[9,6,7,8,4,1],[8,5,7,2,9,9],[6,3,5,4,8,8],
  ],
};

const DECK = Object.entries(RAW_DECK).flatMap(([color, rows]) =>
  rows.map((r, i) => ({
    id: `${color}-${i + 1}`,
    color,
    issues: [
      { issue: r[0], stance: r[1] },
      { issue: r[2], stance: r[3] },
      { issue: r[4], stance: r[5] },
    ],
  }))
);
const DECK_MAP = Object.fromEntries(DECK.map((c) => [c.id, c]));

const DEBATE_EFFECTS = [
  // Exclusive — one shared action this round; only the first player in
  // priority order (lowest votes first) who chooses to act gets it. Once
  // used, nobody else gets a turn this round.
  { id: "swapstates", name: "Swap States", desc: "Trade an eligible State's entire card (issues, weights, tier) with another eligible State's.", needsTwoStates: true, category: "exclusive" },
  { id: "votegrab", name: "Vote Grab", desc: "Gain 3 votes directly \u2014 no target needed.", needsNothing: true, category: "exclusive" },
  { id: "lockout", name: "Lock Out a Candidate", desc: "Bar one color from playing cards to a State this round. Each color can only ever be locked out once per game.", needsColor: true, needsState: true, category: "exclusive" },
  // Universal — every player gets their own turn this round (highest votes
  // first), each choosing to act or pass independently.
  { id: "redraw", name: "Redraw & Decide", desc: "Draw a fresh Ballot card for an eligible State, see it revealed, then swap it in or keep the original \u2014 your call.", needsState: true, needsEligible: true, category: "universal" },
  { id: "rally", name: "Rally the Base", desc: "+1 vote value on any issue your coalition wins at a State.", needsState: true, category: "universal" },
  { id: "tokengrab", name: "Token Grab", desc: "Gain 1 token.", needsNothing: true, category: "universal" },
];
const DEBATE_MAP = Object.fromEntries(DEBATE_EFFECTS.map((d) => [d.id, d]));
// Cost to act escalates round-by-round — Debate only ever opens Rounds
// 2-5, so the schedule starts at Round 2, not Round 1. Free if the target
// State's own color is yours, or if your coalition already leads that Region.
const DEBATE_COST_SCHEDULE = [1, 2, 3, 4];
function debateActionCost(g, player, state) {
  if (!state) return 0; // no-target actions (Vote Grab, Token Grab) are always free
  if (state.color === player.coalition) return 0; // card-color luck — always free, doesn't reflect standing
  const breakdown = regionBreakdown(g)[state.region] || {};
  const max = Object.values(breakdown).length ? Math.max(...Object.values(breakdown).map((d) => d.count)) : 0;
  if (max === 0) return 0; // wide open — nobody's claimed anything here yet
  const myCount = breakdown[player.coalition]?.count || 0;
  const idx = Math.min(Math.max(g.round - 2, 0), DEBATE_COST_SCHEDULE.length - 1);
  const base = DEBATE_COST_SCHEDULE[idx];
  // Tiered by how locked-down the Region already is — cheapest to contest
  // a region someone merely has advantage in, more to break into one
  // someone's actually banking control-bonus on, and MOST to reinforce
  // your own lead (the exact case that would otherwise reward whoever's
  // already ahead — this closes that loophole rather than opening it).
  if (myCount === max) return base + 2; // you already lead here — reinforcing costs the most
  if (max >= 3) return base + 1; // someone else has hit actual region-bonus control
  return base; // someone else merely has advantage, not yet at bonus threshold
}
// A State is only a legal Debate target if at least one of its 3 issues
// matches this round's shared Ballot card draw — the Ballot card gates
// WHICH STATES are in play, even though the actions themselves (Swap
// States, Redraw & Decide) act on the whole State, not a single issue.
function eligibleStates(g) {
  const ballotIssueIds = g.debateBallotCard ? g.debateBallotCard.issues.map((it) => it.issue) : [];
  return g.states.filter((s) => s.issues.some((it) => ballotIssueIds.includes(it.issue)));
}
// Turn order for this round's single shared Debate action: Exclusive cards
// go to whoever's most behind first (lowest personal votes); Universal
// cards go to whoever's most ahead first (highest personal votes), since
// everyone gets a turn either way and there's no scarcity to protect.
function debateOrder(g) {
  const def = DEBATE_MAP[g.debateActionId];
  return [...g.players].sort((a, b) => (def?.category === "exclusive" ? a.personalVotes - b.personalVotes : b.personalVotes - a.personalVotes));
}

const EVENTS = [
  { id: "gag", name: "Gag Order", desc: "No Debate actions may be used this round.", type: "noDebate" },
  { id: "spotlight", name: "Regional Spotlight", desc: "The State in the spotlighted Region counts as 2 toward its Region bonus.", type: "doubleRegion" },
  { id: "recession", name: "Recession Fears", desc: "Neutral-zone issues (stance 4\u20136) are worth +1 vote value this round.", type: "voteBonusZone", zone: "neutral", bonus: 1 },
  { id: "termlimits", name: "Term Limits Scare", desc: "Token spends cost double this round.", type: "doubleTokenCost" },
  { id: "factcheck", name: "Fact-Check Fiasco", desc: "One issue, on one random State, is struck from the record \u2014 unscoreable this round.", type: "removeIssue" },
  { id: "grassroots", name: "Grassroots Surge", desc: "Every player gains 1 free Bonus token immediately.", type: "freeToken" },
  { id: "majority", name: "Silent Majority", desc: "Anti-zone issues (stance 1\u20133) are worth +1 vote value this round.", type: "voteBonusZone", zone: "anti", bonus: 1 },
  { id: "landslide", name: "Landslide Watch", desc: "The State with the most cards played counts as 2 toward its Region bonus. Tied? The one worth more votes.", type: "landslide" },
  { id: "coldsnap", name: "Cold Snap", desc: "No Debate action may target the frozen region this round.", type: "frozenRegion" },
  { id: "frenzy", name: "Media Frenzy", desc: "The cameras love an underdog. The party with the fewest votes wins every tie this round.", type: "tieLead" },
  { id: "polling", name: "Polling Error", desc: "Pro-zone issues (stance 7\u20139) are worth +1 vote value this round.", type: "voteBonusZone", zone: "pro", bonus: 1 },
];
const clamp19 = (n) => Math.max(1, Math.min(9, n));
const zoneOf = (n) => (n <= 3 ? "anti" : n <= 6 ? "neutral" : "pro");
const ZONE_ORDER = ["anti", "neutral", "pro"];
const FIT_QUALITY = {
  0: { label: "Good Fit", icon: "★", color: "#2f7d4f" },
  1: { label: "Worth a Shot", icon: "⚡", color: "#8f6a1f" },
  2: { label: "Terrible Fit", icon: "✗", color: "#a6362c" },
};
function fitQuality(myStance, stateZone) {
  const myZone = zoneOf(myStance);
  const dist = Math.abs(ZONE_ORDER.indexOf(myZone) - ZONE_ORDER.indexOf(stateZone));
  return FIT_QUALITY[dist];
}
// Where a CARD's own printed color sits on a State's Tiebreak Wheel — this
// is what a Card Color tiebreak actually falls back on (step 3 of the
// cascade), and it's easy to lose track of once you've scrolled away from
// the State card itself. Same color as the State = best possible position;
// farthest around the wheel = worst.
// Generic: where a color sits on a State's Tiebreak Wheel, and exactly
// which other colors it beats vs. loses to there. Shared by both the
// Coalition Color badge (State card) and the Card Color badge (hand
// cards) — same wheel math, different color plugged in.
function wheelTiebreakInfo(color, state) {
  const hierarchy = hierarchyForState(state);
  const rank = hierarchy.indexOf(color);
  return { rank, beats: hierarchy.slice(rank + 1), losesTo: hierarchy.slice(0, rank), hierarchy };
}
const clone = (o) => JSON.parse(JSON.stringify(o));
/* ---------------- GAME LOGIC (pure) ---------------- */

function dealNewGame(roomCode, players, noMerge, noDebate, seed) {
  // Shelf port: the game's own seeded generator lives in the state (g.rng), so every device and every replay
  // makes the same draws. Nothing in the rules calls Math.random or Date.now.
  const g = { rng: (seed >>> 0) || 1 };
  const deck = shuffle(g, DECK);
  const hands = {};
  players.forEach((p, i) => {
    hands[p.id] = deck.slice(i * 6, i * 6 + 6).map((c) => c.id);
  });
  // Independent Phase: everyone starts as their own 1-person "coalition,"
  // each assigned a unique color for tiebreaks. Real coalitions only ever
  // form afterward, through the single Consolidation checkpoint after
  // Round 1 (last place rolls up into whoever's directly above them) —
  // unless noMerge is set, in which case everyone stays independent for
  // all 5 rounds and Consolidation never triggers.
  const startColors = shuffle(g, COLORS);
  const coalitions = {};
  const playerList = players.map((p, i) => {
    const color = startColors[i % startColors.length];
    coalitions[color] = { members: [p.id], total: 0 };
    return {
      id: p.id,
      name: p.name,
      isBot: !!p.isBot,
      hand: hands[p.id],
      played: [],
      coalition: color,
      personalVotes: 0,
      tokens: 1, // everyone starts with 1 token
      everLed: false, // permanent — once true (this player's coalition was ever the sole vote leader), neither they nor any coalition they later join can ever count as minority again
      wasLastPlace: false, // permanent — was ever on the losing/rolled-up side of a Consolidation merge
    };
  });
  return Object.assign(g, {
    roomCode,
    v: 0, // shelf port: bumped by every action (apply)
    version: 0, // bumped on every save — lets mutate() detect and retry lost-update races
    phase: "round",
    noMerge: !!noMerge,
    noDebate: !!noDebate,
    players: playerList,
    coalitions,
    round: 0,
    stage: null,
    event: null,
    states: [],
    debateUsed: {},
    nudgeCount: {}, // playerId -> nudges spent this round (also the Nudge Level)
    regionHistory: [], // {round, region, color, playerId, credit}
    carryover: Object.fromEntries(REGIONS.map((r) => [r, { 0: 0, 1: 0, 2: 0 }])),
    regionCredit: Object.fromEntries(REGIONS.map((r) => [r, 0])), // banked, unclaimed regional credit
    consolidation1Done: false,
    lockedOutColors: [], // persists all game — each color can only ever be Locked Out once
    log: noMerge
      ? ["Chaos Mode: five independent campaigns, all 5 rounds — no Consolidation, no coalitions, ever."]
      : ["The Independent Phase begins — five separate campaigns, no coalitions yet."],
    results: null,
  });
}

function pushLog(g, msg) {
  g.log = [...(g.log || []), msg].slice(-30);
}

function computeBalanceGroups(players) {
  const counts = {};
  players.forEach((p) => {
    if (p.coalition) counts[p.coalition] = (counts[p.coalition] || 0) + 1;
  });
  return counts;
}

function determineMinorities(g) {
  // Every coalition tied for fewest members is a minority (e.g. a 2-1-1-1
  // split has three minorities at once). If everyone's the same size,
  // there's no real minority at all. No balance-legality check anymore —
  // coalitions only ever change via the bounded Consolidation mechanic, so
  // there's nothing to validate.
  //
  // No taint/graduation anymore — simulation showed that disqualifying
  // whoever's ever led left 1st place permanently unsubsidized while 2nd
  // and 3rd both got help, even though State-win counts were close to
  // fair across all three. Every non-coalition (solo) faction now gets
  // the same catch-up for the rest of the game, full stop — the only
  // thing that ever excludes a faction is being the size-2 coalition.
  const counts = computeBalanceGroups(g.players);
  const sizes = Object.values(counts);
  if (sizes.length < 2 || new Set(sizes).size === 1) return [];
  const min = Math.min(...sizes);
  return Object.entries(counts).filter(([, n]) => n === min).map(([c]) => c);
}

function isMinorityEligible(g, color) {
  return !!color && (g.minorityColors || []).includes(color);
}

// Minority coalition catch-up: escalates every round, applies to every
// non-coalition faction (no graduation/taint anymore — see
// determineMinorities) — regardless of whether they're currently ahead or
// behind on votes. If you're losing but the coalition isn't why, that's on
// you.
// Scaled DOWN from the original [1,1,2,2,3]/[0,1,2,3,4] — those numbers
// were calibrated back when only 2nd/3rd received the bonus (leader
// excluded) and worked fine there (coalition sat near its ~40% fair
// share). The moment the leader-exclusion was removed so all 3 solo
// factions get it, the coalition collapsed to 16.4% — three recipients at
// full strength is a much bigger combined force than two, not just 50%
// more. Cutting the magnitude (not the recipient list) to compensate.
const MINORITY_TOKEN_SCHEDULE = [1, 1, 1, 1, 2]; // tokens granted at the start of rounds 1-5
const MINORITY_VOTE_BONUS_SCHEDULE = [0, 1, 1, 2, 2]; // +v on every issue the minority wins, rounds 1-5
const MINORITY_REGION_DISCOUNT = 1; // needs 1 fewer State per region-bonus tier, all game

function mintState(g, region, tier, idx) {
  const issueIds = shuffle(g, Object.keys(ISSUES).map(Number)).slice(0, 3);
  return {
    id: `s${g.round}-${idx}`,
    region,
    tier,
    color: COLORS[ri(g, COLORS.length)],
    weights: mintWeightsForTier(g, tier),
    issues: issueIds.map((issue) => ({ issue, stance: 1 + ri(g, 9) })),
    locked: {},
    silenced: {},
    rallyColor: null,
    removedIssueIdx: null,
    plays: {}, // playerId -> {cardId, adjustments: {issueIdx: delta}}
  };
}

function startRound(g) {
  g.round += 1;
  g.stage = (g.noDebate || g.round === 1) ? "cardplay" : "debate";
  g.debateUsed = {};
  g.submitted = {};
  g.tokenTurnIdx = 0;
  // Nudge Level intentionally NOT reset here anymore — it now persists
  // across the whole game, not just within a Round. It only resets when
  // a player actually gets caught and withdraws (see withdraw()).
  g.pendingCatch = null;
  g.cardPlayStartedAt = g.stage === "cardplay" ? (g.clock || null) : null; // the time comes from the action (UI clock), never from the rules
  // Round 1 plays with the exact 6-card hand from setup — no re-deal. From
  // Round 2 on, top hands back up toward 6 (unplayed cards already carried
  // over), capped at a maximum hand of 8.
  if (g.round > 1) {
    g.players.forEach((p) => {
      const keep = p.hand || [];
      const draw = Math.max(0, Math.min(6, 8 - keep.length));
      // Shelf port: draw from cards not already in this hand, so a hand never holds two copies of one card id.
      p.hand = [...keep, ...shuffle(g, DECK.filter((c) => !keep.includes(c.id))).slice(0, draw).map((c) => c.id)];
    });
  }
  const ev = clone(EVENTS[ri(g, EVENTS.length)]);
  if (ev.type === "doubleRegion" || ev.type === "frozenRegion") {
    ev.targetRegion = REGIONS[ri(g, REGIONS.length)];
  }
  g.event = ev;
  const roundTiers = assignRoundTiers(g);
  g.states = REGIONS.map((r, i) => mintState(g, r, roundTiers[i], i));
  if (ev.type === "tieLead") {
    const act = activeCoalitions(g), low = Math.min(...act.map(([, d]) => d.total || 0)), last = act.filter(([, d]) => (d.total || 0) === low).map(([c]) => c);
    ev.color = last.length > 1 ? last[ri(g, last.length)] : last[0]; // level at the bottom: drawn, and shown before anyone plays
    g.states.forEach((s) => { s.lead = ev.color; });
  }
  if (ev.type === "removeIssue") {
    const si = ri(g, g.states.length);
    const ii = ri(g, 3);
    g.states[si].removedIssueIdx = ii;
  }
  if (ev.type === "freeToken") {
    g.players.forEach((p) => (p.tokens += 1));
  }

  // Debate: one shared Ballot card (issue restriction) and one shared
  // Debate action, drawn once for the whole table this round — not per
  // player. Turn order and cost are resolved live in DebatePanel.
  if (g.stage === "debate") {
    g.debateBallotCard = clone(shuffle(g, DECK)[0]);
    g.debateActionId = DEBATE_EFFECTS[ri(g, DEBATE_EFFECTS.length)].id;
    g.debateTurnIdx = 0;
    // Gag Order (noDebate event) short-circuits DebatePanel to a static
    // message with no turn logic ever running — so debateResolved must
    // start true here, or the "Move to Card Play" button (gated on it)
    // would never appear and the round would be stuck with no way out.
    g.debateResolved = g.event?.type === "noDebate";
    g.debateActed = [];
  } else {
    g.debateBallotCard = null;
    g.debateActionId = null;
  }
  g.mulligansUsed = {}; // playerId -> true once they've used their once-per-round discard-2-draw-1

  // Minority status is recomputed fresh every round from current coalition
  // sizes — membership only ever changes at a Consolidation checkpoint, so
  // this just re-confirms the same answer most rounds.
  g.minorityColors = determineMinorities(g);

  // Minority catch-up: applies to every non-coalition faction, every round,
  // for the whole rest of the game — see determineMinorities.
  g.minorityBonuses = [];
  const eligibleMinorities = g.minorityColors || [];
  if (eligibleMinorities.length) {
    const idx = Math.min(g.round - 1, MINORITY_TOKEN_SCHEDULE.length - 1);
    const tokenGrant = MINORITY_TOKEN_SCHEDULE[idx];
    const voteBonus = MINORITY_VOTE_BONUS_SCHEDULE[idx];
    eligibleMinorities.forEach((color) => {
      g.players.forEach((p) => { if (p.coalition === color) p.tokens += tokenGrant; });
      if (voteBonus > 0) g.minorityBonuses.push({ color, bonus: voteBonus });
    });
    pushLog(g, `Minority catch-up: ${eligibleMinorities.join(", ")} each gain ${tokenGrant} token${tokenGrant === 1 ? "" : "s"}${voteBonus > 0 ? ` and +${voteBonus}v on issues won` : ""} this round.`);
  }

  pushLog(g, `Round ${g.round} begins. Event: ${ev.name}. Five new States are open — ${REGIONS.join(", ")}.`);
}

function resolveState(g, state) {
  const hierarchy = hierarchyForState(state);
  const rank = (c) => { const i = hierarchy.indexOf(c); return i < 0 ? 99 : i; };
  const ev = g.event;
  const mb = g.minorityBonuses || [];
  const carryPot = g.carryover?.[state.region] || { 0: 0, 1: 0, 2: 0 };

  // Every play at this State, with its "group" (coalition, or the player
  // themselves in Chaos Mode) and "tie color" (coalition color, or the
  // played card's own color in Chaos Mode) precomputed once.
  const playInfo = {};
  Object.entries(state.plays).forEach(([pid, play]) => {
    if (!play?.cardId) return;
    const card = DECK_MAP[play.cardId];
    const player = g.players.find((p) => p.id === pid);
    if (!player) return;
    playInfo[pid] = {
      card,
      player,
      groupKey: player.coalition, // always set — solo players are their own 1-member "coalition"
      tieColor: player.coalition,
      adjustments: play.adjustments || {},
    };
  });

  const issueResults = state.issues.map((issueObj, idx) => {
    if (state.removedIssueIdx === idx) return { skipped: true };
    const mode = zoneOf(issueObj.stance);
    const contributions = [];
    Object.entries(playInfo).forEach(([pid, info]) => {
      const entry = info.card.issues.find((ic) => ic.issue === issueObj.issue);
      if (!entry) return;
      const delta = info.adjustments[idx] || 0;
      const stance = clamp19(entry.stance + delta);
      contributions.push({ playerId: pid, playerName: info.player.name, groupKey: info.groupKey, tieColor: info.tieColor, cardColor: info.card.color, stance, isSolo: (g.coalitions[info.groupKey]?.members.length || 1) === 1 });
    });
    const carry = carryPot[idx] || 0;
    const printedWeight = (state.weights || WEIGHTS)[idx];
    const eventBonus = (ev?.type === "voteBonusZone" && ev.zone && mode === ev.zone) ? ev.bonus : 0;
    const baseWeight = printedWeight + eventBonus;
    if (contributions.length === 0) return { mode, winnerId: null, weight: 0, baseWeight, printedWeight, eventBonus, carry, contributions };
    let metric;
    if (mode === "anti") metric = (c) => -c.stance;
    else if (mode === "pro") metric = (c) => c.stance;
    else metric = (c) => -Math.abs(c.stance - 5);
    const best = Math.max(...contributions.map(metric));
    const tied = contributions.filter((c) => metric(c) === best);
    let winner = null;
    let tiebreak = null;
    if (tied.length === 1) winner = tied[0];
    else {
      // Number → Coalition Color → Card Color, exactly as before. A
      // solo-favoring rule as the PRIMARY tiebreak overshot badly in
      // simulation (ties are common, so it dominated instead of nudging).
      // This time the Independent Rule only kicks in as a step 4 — a
      // last resort for what would otherwise be a fully unbreakable tie,
      // which should be much rarer.
      const tiedColors = [...new Set(tied.map((c) => c.tieColor))];
      let stuckGroup = null;
      for (const col of hierarchy) {
        const found = tied.filter((c) => c.tieColor === col);
        if (found.length === 1) { winner = found[0]; tiebreak = { type: "hierarchy", tiedColors, resolvedBy: col }; break; }
        if (found.length > 1) { stuckGroup = found; break; }
      }
      // Step 3 of the Tiebreak Card: Coalition Color tied (teammates, or
      // identical chaos colors) — fall to the actual Card Color each of
      // them played, same wheel.
      if (!winner && stuckGroup) {
        for (const col of hierarchy) {
          const found2 = stuckGroup.filter((c) => c.cardColor === col);
          if (found2.length === 1) { winner = found2[0]; tiebreak = { type: "cardColor", tiedColors: [...new Set(stuckGroup.map((c) => c.cardColor))], resolvedBy: col }; break; }
          if (found2.length > 1) break; // truly unbreakable
        }
        if (!winner) {
          // Step 4 — Independent Rule (last resort only): if a solo
          // candidate is part of this final unbreakable knot, they get
          // the nod over any coalition members still tied here.
          const soloInStuck = stuckGroup.filter((c) => c.isSolo);
          if (soloInStuck.length === 1) {
            winner = soloInStuck[0];
            tiebreak = { type: "soloFallback", resolvedBy: winner.tieColor };
          } else {
            tiebreak = { type: "unbreakable", tiedColors: [...new Set(stuckGroup.map((c) => c.cardColor))], stuckColor: stuckGroup[0]?.tieColor };
          }
        }
      }
    }
    let weight = winner ? baseWeight + carry : 0;
    let minorityBonus = 0;
    let rallyBonus = 0;
    if (winner) {
      const hit = mb.find((m) => m.color === winner.tieColor);
      if (hit) { minorityBonus = hit.bonus; weight += minorityBonus; }
    }
    if (winner && state.rallyColor && winner.tieColor === state.rallyColor) { rallyBonus = 1; weight += rallyBonus; }
    return { mode, winnerId: winner?.playerId || null, winnerColor: winner?.tieColor || null, weight, baseWeight, printedWeight, eventBonus, carry, minorityBonus, rallyBonus, contributions, tiebreak };
  });

  // Personal vote totals per issue winner (unchanged — individuals always
  // bank their own personal votes for whichever issues they personally won).
  const totals = {};
  issueResults.forEach((r) => {
    if (r.skipped || !r.winnerId) return;
    totals[r.winnerId] = (totals[r.winnerId] || 0) + r.weight;
  });

  // Coalition-first State win: sum each group's (coalition's) votes here,
  // the group with the most wins the State outright.
  const groupTotals = {};
  Object.entries(totals).forEach(([pid, v]) => {
    const gk = playInfo[pid]?.groupKey || pid;
    if (!groupTotals[gk]) groupTotals[gk] = { votes: 0, members: {} };
    groupTotals[gk].votes += v;
    groupTotals[gk].members[pid] = v;
  });

  let winningGroup = null;
  let stateTiebreak = null;
  const gEntries = Object.entries(groupTotals);
  if (gEntries.length) {
    const max = Math.max(...gEntries.map((e) => e[1].votes));
    const tiedGroups = gEntries.filter((e) => e[1].votes === max).map((e) => e[0]);
    if (tiedGroups.length === 1) winningGroup = tiedGroups[0];
    else {
      // Number → Coalition Color → Card Color, exactly as before, with the
      // Independent Rule added only as a final step 4 for what would
      // otherwise be a fully unresolved deadlock (see matching note in the
      // issue-level resolver above for why it's not the primary step).
      // Tiebreak Card, step 2 — Coalition Color: compare each tied group's
      // own identity color (coalition color, or personal chaos color) on
      // the wheel. Distinct groups always have distinct colors, so this
      // resolves every normal case in one step.
      const ranked = tiedGroups.map((gk) => ({ gk, r: rank(gk) }));
      const minR = Math.min(...ranked.map((x) => x.r));
      const step2Finalists = ranked.filter((x) => x.r === minR).map((x) => x.gk);
      if (step2Finalists.length === 1) {
        winningGroup = step2Finalists[0];
        stateTiebreak = { type: "coalitionColor", tiedGroups, resolvedBy: winningGroup };
      } else {
        // Step 3 — Card Color: defensive fallback (shouldn't normally
        // trigger, since distinct groups have distinct identity colors).
        const candidates = step2Finalists.map((gk) => {
          const colors = Object.values(playInfo).filter((info) => info.groupKey === gk).map((info) => info.tieColor);
          return { gk, bestRank: colors.length ? Math.min(...colors.map(rank)) : 99 };
        });
        const minRank = Math.min(...candidates.map((c) => c.bestRank));
        const finalists = candidates.filter((c) => c.bestRank === minRank);
        if (finalists.length === 1) {
          winningGroup = finalists[0].gk;
          stateTiebreak = { type: "cardColor", tiedGroups: step2Finalists, resolvedBy: winningGroup };
        } else {
          // Step 4 — Independent Rule (last resort only): if exactly one
          // solo faction is among these still-tied finalists, they get
          // the nod over any coalitions still tied here.
          const isSoloGroup = (gk) => (g.coalitions[gk]?.members.length || 1) === 1;
          const soloFinalists = finalists.filter((c) => isSoloGroup(c.gk));
          if (soloFinalists.length === 1) {
            winningGroup = soloFinalists[0].gk;
            stateTiebreak = { type: "soloFallbackState", tiedGroups: step2Finalists, resolvedBy: winningGroup };
          } else {
            stateTiebreak = { type: "unresolved", tiedGroups: step2Finalists };
          }
        }
      }
    }
  }

  let overallWinnerId = null;
  let memberTiebreak = null;
  if (winningGroup) {
    const members = Object.entries(groupTotals[winningGroup].members);
    const max = Math.max(...members.map((e) => e[1]));
    const top = members.filter((e) => e[1] === max).map((e) => e[0]);
    if (top.length === 1) overallWinnerId = top[0];
    else {
      // Teammates tied for personal credit within the winning coalition —
      // Coalition Color can't help here (they're the same coalition), so
      // step to Card Color: whoever played the higher-ranked card color
      // leads the ticket. Still tied after that? Fall back to cumulative
      // personal votes so far this game as the final tiebreaker.
      const byCardColor = top.map((pid) => ({ pid, r: rank(playInfo[pid]?.card.color) }));
      const minR = Math.min(...byCardColor.map((x) => x.r));
      const cardFinalists = byCardColor.filter((x) => x.r === minR).map((x) => x.pid);
      let tbType = "cardColor";
      let resolved;
      if (cardFinalists.length === 1) {
        resolved = cardFinalists[0];
      } else {
        tbType = "personalVotes";
        const withPv = cardFinalists.map((pid) => ({ pid, pv: g.players.find((p) => p.id === pid)?.personalVotes || 0 }));
        withPv.sort((a, b) => b.pv - a.pv);
        resolved = withPv[0].pid;
      }
      overallWinnerId = resolved;
      memberTiebreak = { tied: top, resolvedBy: overallWinnerId, type: tbType };
    }
  }

  return { issueResults, totals, groupTotals, winningGroup, overallWinnerId, stateTiebreak, memberTiebreak };
}

function resolveRound(g) {
  return g.states.map((s) => ({ stateId: s.id, ...resolveState(g, s) }));
}

// Landslide Watch: the State with the most cards; tied, the one worth more votes; still tied, the first in the row
function landslideState(g) {
  const cards = (s) => Object.values(s.plays).filter((p) => p?.cardId).length, worth = (s) => (s.weights || WEIGHTS).reduce((a, b) => a + b, 0);
  return g.states.reduce((a, s) => (!a || cards(s) > cards(a) || (cards(s) === cards(a) && worth(s) > worth(a)) ? s : a), null);
}
function commitRound(g) {
  const resolutions = resolveRound(g);
  const ev = g.event;
  const landslideStateId = ev?.type === "landslide" ? landslideState(g)?.id : null;
  resolutions.forEach((res) => {
    const state = g.states.find((s) => s.id === res.stateId);
    // Carry unclaimed issue-slot votes forward to the same slot, same region, next round.
    if (!g.carryover[state.region]) g.carryover[state.region] = { 0: 0, 1: 0, 2: 0 };
    res.issueResults.forEach((r, idx) => {
      if (r.skipped) return;
      g.carryover[state.region][idx] = r.winnerId ? 0 : (r.baseWeight || 0) + (r.carry || 0);
    });
    Object.entries(res.totals).forEach(([pid, votes]) => {
      const player = g.players.find((p) => p.id === pid);
      if (!player) return;
      player.personalVotes += votes;
      if (player.coalition) {
        g.coalitions[player.coalition].total = (g.coalitions[player.coalition].total || 0) + votes;
      }
    });
    if (res.overallWinnerId) {
      const winner = g.players.find((p) => p.id === res.overallWinnerId);
      if (winner) winner.tokens += 1;
      let credit = 1 + (g.regionCredit[state.region] || 0); // banked credit from prior deadlocks pays out here
      g.regionCredit[state.region] = 0;
      const extra = (ev?.type === "doubleRegion" && state.region === ev.targetRegion) || (ev?.type === "landslide" && state.id === landslideStateId) ? 1 : 0; // counts as 2 States
      credit += extra;
      g.regionHistory.push({
        round: g.round,
        region: state.region,
        color: winner?.coalition,
        playerId: winner?.id,
        credit,
        extra,
      });
      pushLog(g, `${winner?.name}${winner?.coalition ? ` (${winner.coalition})` : ""} carries ${state.region} (Round ${g.round}).`);
    } else {
      g.regionCredit[state.region] = (g.regionCredit[state.region] || 0) + 1;
      pushLog(g, `${state.region} ends in an unresolved deadlock this round. Nobody counts it.`);
    }
  });

  // "everLed" no longer affects minority eligibility (see determineMinorities)
  // — it's kept purely as a diagnostic flag for Sim Mode's "winner was ever
  // the sole leader" stat, so it's still worth tagging every round.
  {
    const totals = Object.entries(g.coalitions).map(([c, d]) => [c, d.total || 0]);
    const maxTotal = Math.max(...totals.map((t) => t[1]));
    const leaders = totals.filter((t) => t[1] === maxTotal).map((t) => t[0]);
    if (leaders.length === 1) {
      const leaderColor = leaders[0];
      const newlyTagged = g.players.filter((p) => p.coalition === leaderColor && !p.everLed);
      newlyTagged.forEach((p) => { p.everLed = true; });
    }
  }
}

function regionBreakdown(g) {
  const out = {};
  REGIONS.forEach((r) => (out[r] = {}));
  g.regionHistory.forEach((h) => {
    const key = h.color;
    if (!key) return;
    if (!out[h.region][key]) out[h.region][key] = { count: 0, wins: 0, credit: 0 }; // count: toward the bonus; wins: States really won
    out[h.region][key].count += 1 + (h.extra || 0);
    out[h.region][key].wins += 1;
    out[h.region][key].credit += h.credit;
  });
  return out;
}

// Region-control bonuses are evaluated PER REGION, not as one grand total
// across all 5 regions — "3 States in a region" means 3 in that specific
// region. A coalition that dominates multiple regions stacks a separate
// bonus for each one it controls.
function applyRegionBonuses(g) {
  const breakdown = regionBreakdown(g);
  const bonuses = {};
  const detail = {}; // key -> [{region, count, bonus}]
  REGIONS.forEach((region) => {
    Object.entries(breakdown[region] || {}).forEach(([key, v]) => {
      const discount = isMinorityEligible(g, key) ? MINORITY_REGION_DISCOUNT : 0;
      const b = bonusForCount(v.count, discount);
      if (b > 0) {
        bonuses[key] = (bonuses[key] || 0) + b;
        detail[key] = [...(detail[key] || []), { region, count: v.count, bonus: b }];
      }
    });
  });
  return { bonuses, detail };
}

function finalizeGame(g) {
  // Unspent Bonus tokens convert directly into personal (and coalition) votes.
  g.players.forEach((p) => {
    p.leftoverTokens = p.tokens;
    p.personalVotes += p.tokens;
    if (p.coalition) {
      g.coalitions[p.coalition].total = (g.coalitions[p.coalition].total || 0) + p.tokens;
    }
    p.tokens = 0;
  });
  const { bonuses, detail } = applyRegionBonuses(g);
  g.regionBonusDetail = detail; // stashed for the results screen breakdown
  // Unified board — works identically whether the "winning coalition" ended
  // up with 5 members or just 1 solo survivor who never merged with anyone.
  Object.keys(g.coalitions).forEach((c) => {
    g.coalitions[c].finalTotal = (g.coalitions[c].total || 0) + (bonuses[c] || 0);
  });
  const ranked = Object.entries(g.coalitions)
    .filter(([, d]) => d.members.length > 0)
    .sort((a, b) => b[1].finalTotal - a[1].finalTotal);
  const winnerColor = ranked[0][0];
  let cabinet;
  if (g.noMerge) {
    // Chaos Mode: every player is their own 1-person faction the whole
    // game, so use the FULL 5-way ranking for the cabinet, not just the
    // "winner's coalition" (which would otherwise just be themselves,
    // leaving the other 4 players with no result to look at at all).
    const roles5 = ["President", "Vice President", "Secretary of State", "Secretary of War", "Secretary of Agriculture"];
    cabinet = ranked.map(([c, d], i) => {
      const m = g.players.find((p) => p.id === d.members[0]);
      return { ...m, role: roles5[i] || "Cabinet Member", coalition: c };
    });
  } else {
    const members = g.players
      .filter((p) => p.coalition === winnerColor)
      .sort((a, b) => b.personalVotes - a.personalVotes || b.leftoverTokens - a.leftoverTokens);
    const roles = ["President", "Vice President", "Secretary of State"];
    cabinet = members.map((m, i) => ({ ...m, role: roles[i] || "Cabinet Member" }));
  }
  g.results = { winnerColor, coalitionBoard: ranked, cabinet, soloWinner: cabinet.length === 1 || !!g.noMerge };
  g.phase = "end";
  pushLog(g, "The election has been called — unspent tokens converted to votes.");
}

// Consolidation checkpoint (after Round 2, only): whichever
// faction is in last place is forced to roll up exactly one spot — never
// straight to the leader — forfeiting every State/regional credit it had
// banked under its own color. Everyone NOT involved in the merge gets a
// consolation token. If the bottom two are tied with each other, they
// merge as peers instead (whichever of them has actually won a State
// keeps its color; automated by wheel order if both/neither have).
function activeCoalitions(g) {
  return Object.entries(g.coalitions).filter(([, d]) => d.members.length > 0);
}

// Core merge mechanics, reused by the standard auto-resolved consolidation,
// the player-chosen merge (2nd checkpoint), and the voluntary side-merge.
function applyMerge(g, losingColor, receivingColor) {
  const losing = g.coalitions[losingColor];
  const receiving = g.coalitions[receivingColor];
  const losingMemberNames = losing.members.map((pid) => g.players.find((p) => p.id === pid)?.name).join(", ");
  const receivingMemberNames = receiving.members.map((pid) => g.players.find((p) => p.id === pid)?.name).join(", ");
  const involvedIds = [...receiving.members, ...losing.members];

  receiving.total = (receiving.total || 0) + (losing.total || 0);
  receiving.members = involvedIds;
  losing.members.forEach((pid) => {
    const p = g.players.find((pl) => pl.id === pid);
    if (p) { p.coalition = receivingColor; p.wasLastPlace = true; }
  });
  delete g.coalitions[losingColor];
  const forfeitedStates = g.regionHistory.filter((h) => h.color === losingColor).length;
  g.regionHistory = g.regionHistory.filter((h) => h.color !== losingColor);
  // everLed is tracked per-player, not per-color, so it survives this merge
  // automatically — no cleanup needed here.

  g.players.forEach((p) => { if (!involvedIds.includes(p.id)) p.tokens += 1; });
  g.minorityColors = determineMinorities(g);

  return { losingColor, receivingColor, losingMemberNames, receivingMemberNames, forfeitedStates };
}

// Who WOULD merge into whom under the standard automatic rule — used as
// the checkpoint-1 behavior, the checkpoint-2 fallback (proposal
// rejected), and to detect whether last place is tied (peer merge) vs.
// unique (gets a real choice at checkpoint 2).
function computeStandardTargets(g) {
  const active = activeCoalitions(g);
  if (active.length <= 1) return null;
  const rank = (c) => { const i = TIE_CYCLE.indexOf(c); return i < 0 ? 99 : i; };
  const ranked = [...active].sort((a, b) => b[1].total - a[1].total);
  const lastTotal = ranked[ranked.length - 1][1].total;
  const lastPlace = ranked.filter(([, d]) => d.total === lastTotal).map(([c]) => c);

  let losingColor, receivingColor, peerMerge = false;
  if (lastPlace.length >= 2) {
    const [a, b] = [...lastPlace].sort((x, y) => rank(x) - rank(y));
    const aHasState = g.regionHistory.some((h) => h.color === a);
    const bHasState = g.regionHistory.some((h) => h.color === b);
    if (aHasState && !bHasState) { receivingColor = a; losingColor = b; }
    else if (bHasState && !aHasState) { receivingColor = b; losingColor = a; }
    else { receivingColor = a; losingColor = b; }
    peerMerge = true;
  } else {
    losingColor = lastPlace[0];
    const remaining = ranked.filter(([c]) => c !== losingColor);
    const secondLastTotal = remaining[remaining.length - 1][1].total;
    const targets = remaining.filter(([, d]) => d.total === secondLastTotal).map(([c]) => c);
    receivingColor = targets.length === 1 ? targets[0] : [...targets].sort((x, y) => rank(x) - rank(y))[0];
  }
  return { losingColor, receivingColor, peerMerge };
}

function runConsolidation(g, checkpointLabel) {
  const targets = computeStandardTargets(g);
  if (!targets) {
    g.lastConsolidation = { skipped: true, checkpoint: checkpointLabel };
    pushLog(g, `${checkpointLabel}: only one faction remains — nothing to consolidate.`);
    return;
  }
  const result = applyMerge(g, targets.losingColor, targets.receivingColor);
  g.lastConsolidation = { checkpoint: checkpointLabel, peerMerge: targets.peerMerge, ...result };
  pushLog(g, `${checkpointLabel}: ${result.losingColor} (${result.losingMemberNames}) rolls up into ${result.receivingColor} (${result.receivingMemberNames}) — forfeits ${result.forfeitedStates} banked State win${result.forfeitedStates === 1 ? "" : "s"}. Everyone else gains 1 token.`);
}
// Which of a player's issues, at States they've actually played, could
// flip to a win with a real ±1 nudge — computed by actually running the
// hypothetical through resolveState (the real scoring + full 4-step
// tiebreak cascade), not a heuristic. So this automatically accounts for
// tiebreaks exactly the way a real nudge would.
function findNudgeOpportunities(game, playerId) {
  const opportunities = {};
  if (!playerId) return opportunities;
  game.states.forEach((st) => {
    const play = st.plays[playerId];
    if (!play) return;
    const current = resolveState(game, st);
    const found = [];
    st.issues.forEach((it, idx) => {
      if (st.locked?.[idx]) return;
      const ir = current.issueResults[idx];
      if (ir.winnerId === playerId) return; // already winning here — nothing to flip
      [1, -1].forEach((dir) => {
        const trial = clone(st);
        trial.plays[playerId].adjustments = trial.plays[playerId].adjustments || {};
        trial.plays[playerId].adjustments[idx] = (trial.plays[playerId].adjustments[idx] || 0) + dir;
        const trialRes = resolveState(game, trial);
        if (trialRes.issueResults[idx].winnerId === playerId) found.push({ issueIdx: idx, dir });
      });
    });
    if (found.length) opportunities[st.id] = found;
  });
  return opportunities;
}

/* ================================================================
   SHELF PORT: the action layer. These are the bodies of the original's
   mutate() callbacks (DebatePanel, CardPlayPanel, ResultsPanel,
   ConsolidationScreen), moved here unchanged in what they do, so any
   device (or a replay) applies them the same way.
   ================================================================ */

// "Term Limits Scare: Token spends cost double this round." The original listed this event but never applied it;
// the port applies it to Debate costs and Nudge payments, as the card says.
const tokenMult = (g) => (g.event && g.event.type === "doubleTokenCost" ? 2 : 1);
// "Cold Snap: No Debate action may target the frozen region this round." Also listed but not applied in the original.
const frozen = (g, st) => !!(st && g.event && g.event.type === "frozenRegion" && g.event.targetRegion === st.region);
function debateCost(g, player, state) { return debateActionCost(g, player, state) * tokenMult(g); }
function nudgeLevel(g, pid) { return ((g.nudgeCount && g.nudgeCount[pid]) || 0) + 1; }
function nudgeCost(g, level) { return level * tokenMult(g); }
const nudgeRanking = (g) => [...g.players].sort((a, b) => b.personalVotes - a.personalVotes);

// what the table is doing right now: 'debate' | 'cardplay' | 'results' (the reveal and Nudge phase) | 'consolidation' | 'end'
function stageOf(g) {
  if (!g || g.phase !== "round") return g ? g.phase : null;
  if (g.stage === "debate") return "debate";
  const sub = Object.values(g.submitted || {}).filter(Boolean).length;
  return sub >= g.players.length ? "results" : "cardplay";
}
// every player the game is waiting on (card play is simultaneous; everything else is one at a time)
function waiting(g) {
  const s = stageOf(g);
  if (s === "end" || !s) return [];
  if (s === "consolidation") return [g.chair];
  if (s === "debate") {
    if (g.debateResolved) return [g.chair];
    const p = debateOrder(g)[g.debateTurnIdx];
    return p ? [p.id] : [g.chair];
  }
  if (s === "cardplay") return g.players.filter((p) => !(g.submitted || {})[p.id]).map((p) => p.id);
  const ord = nudgeRanking(g), i = g.tokenTurnIdx || 0;
  return i < ord.length ? [ord[i].id] : [g.chair];
}
function actor(g) { return waiting(g)[0] || null; }

// What one seat may see: other players' hands, and other players' face-down plays before everyone has locked in,
// are taken out. Bots decide from this (they never peek), and the screens draw from it.
function view(g, pid) {
  const v = clone(g);
  const reveal = stageOf(g) !== "cardplay";
  v.players.forEach((p) => {
    if (p.id === pid) return;
    p.handCount = (p.hand || []).length;
    p.hand = [];
  });
  if (!reveal) v.states.forEach((s) => { Object.keys(s.plays || {}).forEach((k) => { if (k !== pid) delete s.plays[k]; }); });
  if (v.redraw && v.redraw.playerId !== pid) v.redraw = Object.assign({}, v.redraw, { card: null });
  return v;
}

// short beats for every screen to show, one after another (bots and other players are always watchable)
function fx(g, o) {
  g.fxN = (g.fxN || 0) + 1;
  g.fx = [...(g.fx || []), Object.assign({ n: g.fxN, round: g.round }, o)].slice(-16);
}
const tok = (n) => `${n} token${n === 1 ? "" : "s"}`;
const cpu = (p) => (p.isBot ? " (CPU)" : "");

function attemptNudge(g, p, st, targetIssueIdx, targetDir) {
  const level = nudgeLevel(g, p.id);
  const cost = nudgeCost(g, level);
  if (p.tokens < cost) throw new Error("not enough tokens to nudge");
  const play = st.plays[p.id];
  if (!play) throw new Error("no play at that State");
  const before = resolveState(g, st);
  const beforeIssue = before.issueResults[targetIssueIdx];
  const beforeStance = beforeIssue.contributions.find((c) => c.playerId === p.id)?.stance;
  p.tokens -= cost;
  const roll = 1 + ri(g, 6);
  // Catch-check is capped at 5 — a roll of 6 is always safe, no matter
  // how high Level has climbed over the course of a persistent nudging
  // streak. Cost still scales with the real (uncapped) level, so it
  // keeps getting more expensive even once risk plateaus.
  const caught = roll <= Math.min(level, 5);
  const issueName = ISSUES[st.issues[targetIssueIdx].issue];
  const dirTxt = targetDir > 0 ? "+1" : "−1";
  if (caught) {
    g.pendingCatch = { playerId: p.id, stateId: st.id, level, issueIdx: targetIssueIdx, dir: targetDir };
    g.lastRoll = { playerId: p.id, roll, level, caught: true, region: st.region };
    pushLog(g, `⚠ ${p.name} rolled a ${roll} against Nudge Level ${level} at ${st.region} — CAUGHT. Double down or withdraw?`);
    fx(g, { k: "nudge", pid: p.id, who: p.name, stateId: st.id, roll, caught: true, steps: [`${p.name} nudges ${st.region}: ${issueName} ${dirTxt}`, `🎲 Rolling against Nudge Level ${level}…`, `🚨 Rolled a ${roll}: CAUGHT at ${st.region}!`] });
  } else {
    play.adjustments[targetIssueIdx] = (play.adjustments[targetIssueIdx] || 0) + targetDir;
    g.nudgeCount = { ...(g.nudgeCount || {}), [p.id]: level };
    const after = resolveState(g, st);
    const afterIssue = after.issueResults[targetIssueIdx];
    const afterStance = afterIssue.contributions.find((c) => c.playerId === p.id)?.stance;
    const winnerName = (id) => (id ? g.players.find((pl) => pl.id === id)?.name : null);
    g.lastRoll = {
      playerId: p.id, roll, level, caught: false, region: st.region,
      issueName, oldStance: beforeStance, newStance: afterStance,
      issueWinnerBefore: winnerName(beforeIssue.winnerId), issueWinnerAfter: winnerName(afterIssue.winnerId),
      stateWinnerBefore: winnerName(before.overallWinnerId), stateWinnerAfter: winnerName(after.overallWinnerId),
    };
    pushLog(g, `${p.name} spends ${tok(cost)} nudging ${st.region} — rolled a ${roll}, safe. Nudge Level rises to ${level + 1}.`);
    const lr = g.lastRoll;
    const flip = lr.stateWinnerBefore !== lr.stateWinnerAfter ? ` ${st.region} flips to ${lr.stateWinnerAfter || "nobody"}!`
      : lr.issueWinnerBefore !== lr.issueWinnerAfter ? ` ${issueName} flips to ${lr.issueWinnerAfter || "nobody"}.` : "";
    fx(g, { k: "nudge", pid: p.id, who: p.name, stateId: st.id, roll, caught: false, steps: [`${p.name} nudges ${st.region}: ${issueName} ${dirTxt}`, `🎲 Rolling against Nudge Level ${level}…`, `✓ Rolled a ${roll}: safe. ${beforeStance} → ${afterStance}.${flip}`] });
  }
}

function advanceDebate(g, ord, exclusiveClaimed) {
  if (exclusiveClaimed) { g.debateResolved = true; return; }
  g.debateTurnIdx += 1;
  if (g.debateTurnIdx >= ord.length) g.debateResolved = true;
}

const need = (ok, msg) => { if (!ok) throw new Error(msg); };

// apply(state, playerId, action) -> a new state. Throws (and changes nothing) when the action isn't allowed now.
function apply(st, pid, a) {
  need(a && typeof a.t === "string", "an action needs a type");
  const g = clone(st);
  g.v = (g.v || 0) + 1;
  if (typeof a.at === "number" && isFinite(a.at)) g.clock = a.at;
  const p = g.players.find((pl) => pl.id === pid);
  const s = stageOf(g);
  const isChair = pid === g.chair;
  switch (a.t) {
    // ---------- Debate (DebatePanel) ----------
    case "debateAct":
    case "debatePass":
    case "redrawDraw":
    case "redrawDecide": {
      need(s === "debate" && !g.debateResolved, "Debate isn't open");
      const ord = debateOrder(g);
      need(p && ord[g.debateTurnIdx]?.id === pid, "not your Debate turn");
      const d = DEBATE_MAP[g.debateActionId];
      if (a.t === "debatePass") {
        need(!g.redraw, "finish your redraw first");
        pushLog(g, `${p.name}${cpu(p)} passes on Debate.`);
        fx(g, { k: "debate", pid, who: p.name, steps: [`${p.name} passes on Debate.`] });
        advanceDebate(g, ord, false);
        return g;
      }
      if (a.t === "redrawDraw") {
        need(d.id === "redraw" && !g.redraw, "nothing to draw");
        const st0 = g.states[a.stateIdx];
        need(st0 && eligibleStates(g).includes(st0) && !frozen(g, st0), "that State isn't a legal target");
        g.redraw = { playerId: pid, stateIdx: a.stateIdx, card: clone(shuffle(g, DECK)[0]) };
        fx(g, { k: "debate", pid, who: p.name, stateId: st0.id, steps: [`${p.name} draws a replacement card for ${st0.region}…`] });
        return g;
      }
      if (a.t === "redrawDecide") {
        need(g.redraw && g.redraw.playerId === pid, "draw a card first");
        const st0 = g.states[g.redraw.stateIdx];
        const drawn = g.redraw.card;
        const actCost = debateCost(g, p, st0);
        if (a.swap) {
          need(p.tokens >= actCost, "not enough tokens");
          p.tokens -= actCost;
          st0.issues = drawn.issues.map((it) => ({ ...it }));
          st0.color = drawn.color;
          pushLog(g, `${p.name} redraws ${st0.region} — swaps in a fresh ${drawn.color} card (cost ${tok(actCost)}).`);
          fx(g, { k: "debate", pid, who: p.name, stateId: st0.id, steps: [`${p.name} swaps a fresh ${drawn.color} card into ${st0.region}.`] });
        } else {
          pushLog(g, `${p.name} redraws ${st0.region}, sees it, and keeps the original — free.`);
          fx(g, { k: "debate", pid, who: p.name, stateId: st0.id, steps: [`${p.name} keeps ${st0.region}'s original card.`] });
        }
        g.redraw = null;
        advanceDebate(g, ord, false);
        return g;
      }
      // debateAct
      need(g.event?.type !== "noDebate", "Gag Order: no Debate this round");
      need(d && d.id !== "redraw", "use Draw for Redraw & Decide");
      const elig = eligibleStates(g);
      if (d.id === "swapstates") {
        const A = g.states[a.stateIdx], B = g.states[a.otherStateIdx];
        need(A && B && A.id !== B.id && elig.includes(A) && elig.includes(B) && !frozen(g, A) && !frozen(g, B), "pick two different eligible States");
        const actCost = Math.max(debateCost(g, p, A), debateCost(g, p, B));
        need(p.tokens >= actCost, "not enough tokens");
        p.tokens -= actCost;
        ["issues", "weights", "tier", "color", "removedIssueIdx"].forEach((f) => { const tmp = A[f]; A[f] = B[f]; B[f] = tmp; });
        pushLog(g, `${p.name} swaps ${A.region} ↔ ${B.region} entirely (cost ${tok(actCost)}).`);
        fx(g, { k: "debate", pid, who: p.name, stateId: A.id, steps: [`${p.name} uses Swap States…`, `${A.region} ↔ ${B.region} swap cards.`] });
        advanceDebate(g, ord, true); // Exclusive — claimed, nobody else gets a turn this round
        return g;
      }
      if (d.id === "votegrab") {
        p.personalVotes += 3;
        if (p.coalition) g.coalitions[p.coalition].total = (g.coalitions[p.coalition].total || 0) + 3;
        pushLog(g, `${p.name}${cpu(p)} uses Vote Grab — +3v, free.`);
        fx(g, { k: "debate", pid, who: p.name, steps: [`${p.name} uses Vote Grab…`, `${p.name} gains 3 votes.`] });
        advanceDebate(g, ord, true);
        return g;
      }
      if (d.id === "lockout") {
        const st0 = g.states[a.stateIdx];
        need(st0 && !frozen(g, st0), "that State can't be targeted");
        need(COLORS.includes(a.color) && !(g.lockedOutColors || []).includes(a.color), "pick a color that hasn't been locked out");
        const actCost = debateCost(g, p, st0);
        need(p.tokens >= actCost, "not enough tokens");
        p.tokens -= actCost;
        st0.silenced[a.color] = true;
        g.lockedOutColors = [...(g.lockedOutColors || []), a.color];
        pushLog(g, `${p.name} locks ${a.color} out of ${st0.region} (cost ${tok(actCost)}) — ${a.color} can never be locked out again this game.`);
        fx(g, { k: "debate", pid, who: p.name, stateId: st0.id, steps: [`${p.name} uses Lock Out…`, `${a.color} cards can't be played at ${st0.region} this round.`] });
        advanceDebate(g, ord, true);
        return g;
      }
      if (d.id === "rally") {
        const st0 = g.states[a.stateIdx];
        need(st0 && !frozen(g, st0), "that State can't be targeted");
        const actCost = debateCost(g, p, st0);
        need(p.tokens >= actCost, "not enough tokens");
        p.tokens -= actCost;
        st0.rallyColor = p.coalition || null;
        pushLog(g, `${p.name}${cpu(p)} rallies the base at ${st0.region} (cost ${tok(actCost)}).`);
        fx(g, { k: "debate", pid, who: p.name, stateId: st0.id, steps: [`${p.name} uses Rally the Base…`, `${p.name} rallies at ${st0.region}: +1v on issues ${p.coalition} wins there.`] });
      }
      if (d.id === "tokengrab") {
        p.tokens += 1;
        pushLog(g, `${p.name}${cpu(p)} uses Token Grab — +1 token, free.`);
        fx(g, { k: "debate", pid, who: p.name, steps: [`${p.name} uses Token Grab: +1 token.`] });
      }
      advanceDebate(g, ord, false);
      return g;
    }
    case "toCardplay": {
      need(isChair && s === "debate" && g.debateResolved, "only the Chair opens Card Play, once Debate is done");
      g.stage = "cardplay";
      g.cardPlayStartedAt = g.clock || null;
      fx(g, { k: "stage", pid, steps: ["Card Play is open."] });
      return g;
    }
    // ---------- Card Play (CardPlayPanel) ----------
    case "mulligan": {
      need(s === "cardplay" && p && !(g.submitted || {})[pid], "you can't mulligan now");
      need(!(g.mulligansUsed || {})[pid], "Mulligan already used this Round");
      const [d1, d2] = a.discard || [];
      need(d1 && d2 && d1 !== d2 && p.hand.includes(d1) && p.hand.includes(d2), "pick 2 cards from your hand");
      const pool = DECK.filter((c) => !p.hand.includes(c.id));
      const drawn = pool[ri(g, pool.length)];
      p.hand = [...p.hand.filter((cid) => cid !== d1 && cid !== d2), drawn.id];
      g.mulligansUsed = { ...(g.mulligansUsed || {}), [pid]: true };
      pushLog(g, `${p.name} discards 2 cards to draw 1 new one — net down a card this round, refills at the top of next Round.`);
      return g;
    }
    case "submit": {
      need(s === "cardplay" && p && !(g.submitted || {})[pid], "you can't lock in now");
      const plays = a.plays || {};
      const used = new Set();
      Object.entries(plays).forEach(([cid, sid]) => {
        if (!sid) return;
        need(p.hand.includes(cid), "that card isn't in your hand");
        const gs = g.states.find((x) => x.id === sid);
        need(gs, "no such State");
        need(!used.has(sid), "one card per State");
        need(!gs.silenced?.[DECK_MAP[cid].color], `${DECK_MAP[cid].color} is locked out of ${gs.region}`);
        used.add(sid);
      });
      let playedCount = 0;
      p.hand.forEach((cid) => {
        const sid = plays[cid];
        if (!sid) return;
        const gs = g.states.find((x) => x.id === sid);
        gs.plays[pid] = { cardId: cid, adjustments: {} };
        p.played = [...new Set([...(p.played || []), DECK_MAP[cid].color])];
        playedCount += 1;
      });
      // Unplayed cards carry over into next round's hand (see startRound).
      p.hand = p.hand.filter((cid) => !plays[cid]);
      g.submitted = { ...(g.submitted || {}), [pid]: true };
      pushLog(g, p.isBot ? `${p.name} (CPU) locks in plays (${playedCount} card${playedCount === 1 ? "" : "s"}).` : `${p.name} has locked in their plays (${playedCount} card${playedCount === 1 ? "" : "s"}).`);
      fx(g, { k: "submit", pid, who: p.name, steps: [`${p.name} locks in ${playedCount} card${playedCount === 1 ? "" : "s"}, face down.`] });
      if (stageOf(g) === "results") fx(g, { k: "reveal", pid, steps: ["Everyone's locked in. The cards are revealed!"] });
      return g;
    }
    // ---------- Results and the Token Nudge Phase (ResultsPanel) ----------
    case "nudge":
    case "nudgePass":
    case "doubleDown":
    case "withdraw":
    case "continue": {
      need(s === "results", "the Nudge phase isn't open");
      const ord = nudgeRanking(g);
      const tp = ord[g.tokenTurnIdx || 0];
      need(tp && tp.id === pid, "not your Nudge turn");
      if (a.t === "nudge") {
        need(!g.pendingCatch && !g.withdrawn, "decide on the catch first");
        const st0 = g.states.find((x) => x.id === a.stateId);
        need(st0 && st0.plays[pid], "you have no play at that State");
        need([0, 1, 2].includes(a.issueIdx) && !st0.locked?.[a.issueIdx], "pick an issue");
        need(a.dir === 1 || a.dir === -1, "nudge +1 or −1");
        attemptNudge(g, p, st0, a.issueIdx, a.dir);
        return g;
      }
      if (a.t === "doubleDown") {
        const pc = g.pendingCatch;
        need(pc && pc.playerId === pid, "you weren't caught");
        need(p.tokens >= nudgeCost(g, pc.level + 1), "not enough tokens to double down");
        const st0 = g.states.find((x) => x.id === pc.stateId);
        g.nudgeCount = { ...(g.nudgeCount || {}), [p.id]: pc.level }; // Level rises even though caught
        g.pendingCatch = null;
        attemptNudge(g, p, st0, pc.issueIdx, pc.dir);
        return g;
      }
      if (a.t === "withdraw") {
        const pc = g.pendingCatch;
        need(pc && pc.playerId === pid, "you weren't caught");
        const st0 = g.states.find((x) => x.id === pc.stateId);
        const preCatch = resolveState(g, st0);
        const lostVotes = preCatch.totals[p.id] || 0;
        delete st0.plays[p.id];
        st0.fraudIncidents = [...(st0.fraudIncidents || []), { playerName: p.name, roll: null, meterAtCatch: pc.level, lostVotes }];
        // Getting caught and walking away is what resets Nudge Level now —
        // not the Round boundary. Back to 1 for whenever nudging starts again.
        g.nudgeCount = { ...(g.nudgeCount || {}), [p.id]: 0 };
        pushLog(g, p.isBot
          ? `🚨 ${p.name} (CPU) withdraws from ${st0.region} after getting caught — forfeits ${lostVotes}v, Nudge Level resets to 1.`
          : `🚨 ${p.name} withdraws from ${st0.region} after getting caught — forfeits ${lostVotes}v, Nudge Level resets to 1, done nudging this Round.`);
        g.withdrawn = { playerId: pid, region: st0.region, lostVotes };
        g.lastRoll = null;
        g.pendingCatch = null;
        fx(g, { k: "withdraw", pid, who: p.name, stateId: st0.id, steps: [`${p.name} withdraws from ${st0.region} and forfeits ${lostVotes}v.`] });
        // Deliberately NOT advancing the turn here: the player sees the summary first, then Continue.
        return g;
      }
      if (a.t === "continue") {
        need(g.withdrawn && g.withdrawn.playerId === pid, "nothing to continue from");
        g.withdrawn = null;
        g.tokenTurnIdx = (g.tokenTurnIdx || 0) + 1;
        g.lastRoll = null;
        return g;
      }
      // nudgePass
      need(!g.pendingCatch && !g.withdrawn, "decide on the catch first");
      if (!(g.lastRoll && g.lastRoll.playerId === pid)) fx(g, { k: "npass", pid, who: p.name, steps: [`${p.name} passes on nudging.`] });
      g.tokenTurnIdx = (g.tokenTurnIdx || 0) + 1;
      g.lastRoll = null;
      return g;
    }
    case "finalize": {
      need(isChair && s === "results" && (g.tokenTurnIdx || 0) >= g.players.length, "only the Chair finalizes, once every Nudge turn is done");
      commitRound(g);
      g.tokenTurnIdx = 0;
      g.submitted = {};
      g.lastRoll = null;
      if (!g.noMerge && g.round === 1 && !g.consolidation1Done) {
        g.phase = "consolidation";
        pushLog(g, "Round 1 complete — Consolidation checkpoint opens.");
        fx(g, { k: "stage", pid, steps: ["Round 1 is in the books. Consolidation time."] });
      } else if (g.round >= 5) {
        finalizeGame(g);
        fx(g, { k: "stage", pid, steps: ["The election has been called!"] });
      } else {
        startRound(g);
        fx(g, { k: "round", pid, steps: [`Round ${g.round} begins: ${g.event.name}.`] });
      }
      return g;
    }
    // ---------- Consolidation (ConsolidationScreen) ----------
    case "consolidate": {
      need(isChair && g.phase === "consolidation" && !g.consolidation1Done, "only the Chair runs Consolidation");
      runConsolidation(g, "Consolidation Checkpoint (after Round 1)");
      g.consolidation1Done = true;
      return g;
    }
    case "proceed": {
      need(isChair && g.phase === "consolidation" && g.consolidation1Done, "run Consolidation first");
      g.phase = "round";
      startRound(g);
      fx(g, { k: "round", pid, steps: [`Round ${g.round} begins: ${g.event.name}.`] });
      return g;
    }
  }
  throw new Error("unknown action " + a.t);
}
function check(st, pid, a) { try { apply(st, pid, a); return null; } catch (e) { return e.message; } }

// A new game. opts: { seed, players: [{ id, name, isBot }] (5 seats), noMerge, noDebate, chair, at, roomCode }
const DEFAULT_NAMES = ["Spud Bot", "Auto-Artichoke", "Radbot", "Cybercelery", "Mecha-Marrow"];
function newGame(opts) {
  opts = opts || {};
  const players = opts.players || DEFAULT_NAMES.map((n, i) => ({ id: "bot-" + i, name: n, isBot: true }));
  const g = dealNewGame(opts.roomCode || "LOCAL", players, opts.noMerge, opts.noDebate, opts.seed);
  g.chair = opts.chair || (players.find((p) => !p.isBot) || players[0]).id;
  g.clock = typeof opts.at === "number" ? opts.at : null;
  g.fx = [];
  g.fxN = 0;
  g.lastRoll = null;
  g.withdrawn = null;
  g.redraw = null;
  startRound(g);
  fx(g, { k: "round", pid: null, steps: [`Round 1 begins: ${g.event.name}.`] });
  return g;
}

const ONION = {
  // data
  ISSUES, REGIONS, COLORS, PARTY_NAMES, TIE_CYCLE, WEIGHTS, TIER_LABEL, DECK, DECK_MAP, DEBATE_EFFECTS, DEBATE_MAP,
  EVENTS, MINORITY_TOKEN_SCHEDULE, MINORITY_VOTE_BONUS_SCHEDULE, MINORITY_REGION_DISCOUNT, FIT_QUALITY, ZONE_ORDER,
  // pure helpers the screens use
  hierarchyForState, bonusForCount, debateActionCost, debateCost, nudgeLevel, nudgeCost, tokenMult, frozen, eligibleStates,
  debateOrder, nudgeRanking, clamp19, zoneOf, fitQuality, wheelTiebreakInfo, clone, isMinorityEligible, resolveState,
  resolveRound, landslideState, regionBreakdown, applyRegionBonuses, findNudgeOpportunities, computeStandardTargets, activeCoalitions,
  // the engine
  newGame, apply, check, stageOf, waiting, actor, view, isOver: (g) => !!g && g.phase === "end",
  // for the balance lab (simlab.js): the original's internals, unchanged
  _: { dealNewGame, startRound, commitRound, finalizeGame, runConsolidation, rand, ri, shuffle, pushLog },
};
root.ONION = ONION;
if (typeof module !== "undefined" && module.exports) module.exports = ONION;
})(typeof window !== "undefined" ? window : globalThis);
