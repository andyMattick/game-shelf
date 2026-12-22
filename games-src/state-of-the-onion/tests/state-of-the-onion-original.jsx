import React, { useState, useEffect, useRef, useCallback } from "react";

/* ============================================================
   STATE OF THE ONION — online edition
   Design notes / assumptions (see chat for full list):
   - 5 players, one shared game document in window.storage (shared:true)
   - Hidden info (hands, face-down plays) is hidden by the UI only —
     anyone poking at storage directly could see it. Fine for a
     friendly table, flagged here for honesty.
   - The room's first-joined player is the "Chair" (host) and is the
     only one who triggers phase transitions that involve randomness
     (dealing, drawing states/events, revealing, finalizing) so two
     devices never generate conflicting random results.
   - 60-card shared deck dealt 12 per player (5x12=60). States are
     procedurally minted by the Chair each round (3 issues, order +
     stance 1-9), using the same issue pool & scoring rules as hand
     cards.
   ============================================================ */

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
  if (idx < 0) return TIE_CYCLE;
  return [...TIE_CYCLE.slice(idx), ...TIE_CYCLE.slice(0, idx)];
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
const mintWeightsForTier = (tier) => {
  const pool = TIERED_WEIGHT_SETS[tier] || TIERED_WEIGHT_SETS.medium;
  return pool[Math.floor(Math.random() * pool.length)];
};
function assignRoundTiers() {
  const wide = Math.random() < 0.5;
  const tiers = wide
    ? ["big", "medium", "medium", "medium", "small"]
    : ["big", "medium", "medium", "small", "small"];
  return shuffle(tiers);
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
  { id: "spotlight", name: "Regional Spotlight", desc: "States won in the spotlighted region count double toward regional control this round.", type: "doubleRegion" },
  { id: "recession", name: "Recession Fears", desc: "Neutral-zone issues (stance 4\u20136) are worth +1 vote value this round.", type: "voteBonusZone", zone: "neutral", bonus: 1 },
  { id: "termlimits", name: "Term Limits Scare", desc: "Token spends cost double this round.", type: "doubleTokenCost" },
  { id: "factcheck", name: "Fact-Check Fiasco", desc: "One issue, on one random State, is struck from the record \u2014 unscoreable this round.", type: "removeIssue" },
  { id: "grassroots", name: "Grassroots Surge", desc: "Every player gains 1 free Bonus token immediately.", type: "freeToken" },
  { id: "majority", name: "Silent Majority", desc: "Anti-zone issues (stance 1\u20133) are worth +1 vote value this round.", type: "voteBonusZone", zone: "anti", bonus: 1 },
  { id: "landslide", name: "Landslide Watch", desc: "The most hotly-contested State (most cards played) grants bonus regional credit.", type: "landslide" },
  { id: "coldsnap", name: "Cold Snap", desc: "No Debate action may target the frozen region this round.", type: "frozenRegion" },
  { id: "frenzy", name: "Media Frenzy", desc: "A chaotic news cycle \u2014 the tiebreak hierarchy color leads coverage everywhere this round.", type: "none" },
  { id: "polling", name: "Polling Error", desc: "Pro-zone issues (stance 7\u20139) are worth +1 vote value this round.", type: "voteBonusZone", zone: "pro", bonus: 1 },
];

/* ---------------- HELPERS ---------------- */

const uid = () => Math.random().toString(36).slice(2, 10);
const roomCodeGen = () => {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let s = "";
  for (let i = 0; i < 5; i++) s += letters[Math.floor(Math.random() * letters.length)];
  return s;
};
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const clamp19 = (n) => Math.max(1, Math.min(9, n));
const zoneOf = (n) => (n <= 3 ? "anti" : n <= 6 ? "neutral" : "pro");
const zoneLabel = { anti: "Anti \u2014 lowest wins", neutral: "Neutral \u2014 closest to 5 wins", pro: "Pro \u2014 highest wins" };
const zoneIcon = { anti: "\u25bc", neutral: "\u25c6", pro: "\u25b2" };
const zoneColor = { anti: "var(--zoneAnti)", neutral: "var(--zoneNeutral)", pro: "var(--zonePro)" };
function ZoneTag({ stance, showLabel }) {
  const z = zoneOf(stance);
  return (
    <span style={{ color: zoneColor[z], fontWeight: 700 }}>
      {zoneIcon[z]}{showLabel ? ` ${zoneLabel[z]}` : ""}
    </span>
  );
}
const zoneBg = { anti: "rgba(61,107,122,0.13)", neutral: "rgba(143,106,31,0.13)", pro: "rgba(163,74,31,0.13)" };
// Block-level tint for a whole issue row/pill — background + left border in
// the zone's color, so the category reads at a glance, not just the icon.
function zoneBlockStyle(stance, extra) {
  const z = zoneOf(stance);
  return { background: zoneBg[z], borderLeft: `4px solid ${zoneColor[z]}`, ...extra };
}
// How well a card's own stance would likely score against a State's
// stance on the SAME issue — zone-distance based, not exact numbers:
// same zone (e.g. neutral-on-neutral) = Good Fit; one zone apart (e.g.
// high-on-mid) = Worth a Shot; opposite zones (e.g. high-on-low) =
// Terrible Fit. Colors deliberately distinct from the Anti/Neutral/Pro
// zone colors so the two systems never get confused with each other.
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
function colorList(colors) {
  if (colors.length === 0) return <i>nobody</i>;
  return colors.map((c, i) => <React.Fragment key={c}>{i > 0 && ", "}<b style={{ color: `var(--${c})` }}>{c}</b></React.Fragment>);
}
function ZoneLegend() {
  return (
    <div className="row" style={{ gap: 14, flexWrap: "wrap", fontSize: 11, background: "#fff", border: "1.5px solid var(--ink)", borderRadius: 6, padding: "5px 10px", marginBottom: 8 }}>
      <span style={{ fontWeight: 700, opacity: 0.7 }}>Color key:</span>
      {["anti", "neutral", "pro"].map((z) => (
        <span key={z} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <span style={{ width: 11, height: 11, borderRadius: 3, background: zoneColor[z], display: "inline-block", border: "1px solid var(--ink)" }} />
          <b style={{ color: zoneColor[z] }}>{zoneIcon[z]}</b> {zoneLabel[z]}
        </span>
      ))}
    </div>
  );
}
const clone = (o) => JSON.parse(JSON.stringify(o));

// Sound effects — synthesized with the Web Audio API rather than external
// audio files, so there's nothing to fetch and nothing that can 404. A
// single shared AudioContext is reused across calls (browsers cap how
// many can exist, and creating a fresh one per sound is wasteful).
let _audioCtx = null;
function getAudioCtx() {
  try {
    if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (_audioCtx.state === "suspended") _audioCtx.resume();
    return _audioCtx;
  } catch (e) { return null; }
}
function playTone(freq, startDelay = 0, duration = 0.14, type = "sine", volume = 0.18) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = ctx.currentTime + startDelay;
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch (e) { /* audio unavailable — fail silently, never block gameplay */ }
}
function playLockInSound() { playTone(660, 0, 0.09); playTone(880, 0.08, 0.13); }
function playStageCompleteSound() { playTone(523, 0, 0.1); playTone(659, 0.09, 0.1); playTone(784, 0.18, 0.22); }
function playHurryUpSound() { playTone(300, 0, 0.1, "square", 0.14); playTone(300, 0.16, 0.1, "square", 0.14); }

async function loadGame(roomCode) {
  try {
    const r = await window.storage.get(`game:${roomCode}`, true);
    return r ? JSON.parse(r.value) : null;
  } catch {
    return null;
  }
}
async function saveGame(roomCode, state) {
  try {
    await window.storage.set(`game:${roomCode}`, JSON.stringify(state), true);
  } catch (e) {
    console.error("save failed", e);
  }
}
async function loadIdentity(roomCode) {
  try {
    const r = await window.storage.get(`identity:${roomCode}`, false);
    return r ? JSON.parse(r.value) : null;
  } catch {
    return null;
  }
}
async function saveIdentity(roomCode, obj) {
  try {
    await window.storage.set(`identity:${roomCode}`, JSON.stringify(obj), false);
  } catch (e) {}
}

/* ---------------- GAME LOGIC (pure) ---------------- */

function dealNewGame(roomCode, players, noMerge, noDebate) {
  const deck = shuffle(DECK);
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
  const startColors = shuffle(COLORS);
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
  return {
    roomCode,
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
  };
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

function mintState(region, tier) {
  const issueIds = shuffle(Object.keys(ISSUES).map(Number)).slice(0, 3);
  return {
    id: uid(),
    region,
    tier,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    weights: mintWeightsForTier(tier),
    issues: issueIds.map((issue) => ({ issue, stance: 1 + Math.floor(Math.random() * 9) })),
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
  g.cardPlayStartedAt = g.stage === "cardplay" ? Date.now() : null;
  // Round 1 plays with the exact 6-card hand from setup — no re-deal. From
  // Round 2 on, top hands back up toward 6 (unplayed cards already carried
  // over), capped at a maximum hand of 8.
  if (g.round > 1) {
    g.players.forEach((p) => {
      const keep = p.hand || [];
      const draw = Math.max(0, Math.min(6, 8 - keep.length));
      p.hand = [...keep, ...shuffle(DECK).slice(0, draw).map((c) => c.id)];
    });
  }
  const ev = clone(EVENTS[Math.floor(Math.random() * EVENTS.length)]);
  if (ev.type === "doubleRegion" || ev.type === "frozenRegion") {
    ev.targetRegion = REGIONS[Math.floor(Math.random() * REGIONS.length)];
  }
  g.event = ev;
  const roundTiers = assignRoundTiers();
  g.states = REGIONS.map((r, i) => mintState(r, roundTiers[i]));
  if (ev.type === "removeIssue") {
    const si = Math.floor(Math.random() * g.states.length);
    const ii = Math.floor(Math.random() * 3);
    g.states[si].removedIssueIdx = ii;
  }
  if (ev.type === "freeToken") {
    g.players.forEach((p) => (p.tokens += 1));
  }

  // Debate: one shared Ballot card (issue restriction) and one shared
  // Debate action, drawn once for the whole table this round — not per
  // player. Turn order and cost are resolved live in DebatePanel.
  if (g.stage === "debate") {
    g.debateBallotCard = shuffle(DECK)[0];
    g.debateActionId = DEBATE_EFFECTS[Math.floor(Math.random() * DEBATE_EFFECTS.length)].id;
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

function commitRound(g) {
  const resolutions = resolveRound(g);
  const ev = g.event;
  let landslideStateId = null;
  if (ev?.type === "landslide") {
    let max = -1;
    g.states.forEach((s) => {
      const n = Object.values(s.plays).filter((p) => p?.cardId).length;
      if (n > max) {
        max = n;
        landslideStateId = s.id;
      }
    });
  }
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
      if (ev?.type === "doubleRegion" && state.region === ev.targetRegion) credit += 1;
      if (ev?.type === "landslide" && state.id === landslideStateId) credit += 1;
      g.regionHistory.push({
        round: g.round,
        region: state.region,
        color: winner?.coalition,
        playerId: winner?.id,
        credit,
      });
      pushLog(g, `${winner?.name}${winner?.coalition ? ` (${winner.coalition})` : ""} carries ${state.region} (Round ${g.round}).`);
    } else {
      g.regionCredit[state.region] = (g.regionCredit[state.region] || 0) + 1;
      pushLog(g, `${state.region} ends in an unresolved deadlock this round — its regional credit rolls into next round's State there.`);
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
    if (!out[h.region][key]) out[h.region][key] = { count: 0, credit: 0 };
    out[h.region][key].count += 1;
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

/* ---------------- UI PRIMITIVES ---------------- */

const FONT_STYLE = `
@import url('https://fonts.googleapis.com/css2?family=Anton&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&family=JetBrains+Mono:wght@400;700&display=swap');
.soo * { box-sizing: border-box; }
.soo {
  --paper: #ece3cd; --paper2: #e2d7ba; --ink: #241f1a; --navy: #1e3a5f; --navy2:#16324e;
  --gold: #b8892b; --gold2:#8f6a1f;
  --RED:#a6362c; --BLUE:#3d7fc4; --GREEN:#47643a; --BLACK:#2a2a2a; --YELLOW:#c9922c;
  --zoneAnti:#3d6b7a; --zoneNeutral:#8f6a1f; --zonePro:#a34a1f;
  background: var(--paper);
  background-image: radial-gradient(circle at 20% 10%, rgba(30,58,95,0.05), transparent 40%), radial-gradient(circle at 85% 90%, rgba(184,137,43,0.08), transparent 45%);
  color: var(--ink);
  font-family: 'Source Serif 4', Georgia, serif;
  min-height: 100vh;
  padding: 0 0 60px 0;
}
.soo h1,.soo h2,.soo h3,.soo .display { font-family:'Anton', sans-serif; letter-spacing:0.02em; text-transform:uppercase; }
.soo .mono { font-family:'JetBrains Mono', monospace; }
.masthead { background: var(--navy); color: var(--paper); padding: 22px 20px 26px; text-align:center; border-bottom: 6px solid var(--gold); position:relative; }
.masthead h1 { font-size: clamp(28px,6vw,46px); margin:0; line-height:1; }
.masthead .sub { font-family:'Source Serif 4'; font-style:italic; opacity:0.85; margin-top:6px; font-size:14px; }
.wrap { max-width: 900px; margin: 0 auto; padding: 20px 16px; }
.card-panel { background: #fbf6e9; border:2px solid var(--ink); border-radius: 4px; padding:18px; margin-bottom:16px; box-shadow: 4px 4px 0 rgba(36,31,26,0.15); }
.btn { font-family:'Anton',sans-serif; letter-spacing:0.03em; text-transform:uppercase; background: var(--navy); color:#fff; border:2px solid var(--ink); border-radius:3px; padding:10px 18px; cursor:pointer; font-size:14px; transition: transform .1s; }
.btn:hover { transform: translateY(-1px); }
.btn:disabled { opacity:0.4; cursor:not-allowed; }
.btn.gold { background: var(--gold); color: var(--ink); }
.btn.outline { background:transparent; color: var(--navy); }
.btn.sm { padding:6px 10px; font-size:11px; }
.btn.lg { padding:18px 36px; font-size:22px; box-shadow: 3px 3px 0 rgba(36,31,26,0.4); }
.input { font-family:'Source Serif 4'; padding:9px 10px; border:2px solid var(--ink); border-radius:3px; background:#fff; width:100%; font-size:15px; }
.badge { display:inline-flex; align-items:center; gap:6px; border-radius:999px; padding:4px 10px; font-size:12px; font-family:'JetBrains Mono'; border:2px solid var(--ink); }
.pin { width:34px; height:34px; border-radius:50%; border:3px solid var(--ink); display:flex; align-items:center; justify-content:center; font-family:'Anton'; color:#fff; font-size:14px; flex-shrink:0; }
.row { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
.grid2 { display:grid; grid-template-columns: 1fr 1fr; gap:14px; }
@media (max-width: 640px){ .grid2 { grid-template-columns: 1fr; } }
.divider { height:2px; background: repeating-linear-gradient(90deg, var(--ink) 0 8px, transparent 8px 14px); margin: 14px 0; opacity:0.5;}
.issue-pill { border:1.5px solid var(--ink); border-radius:3px; padding:6px 8px; font-size:12px; background:#fff; margin-bottom:6px; }
.state-card { border:2px solid var(--ink); border-radius:4px; padding:12px; background:#fff8ea; margin-bottom:12px; }
.region-space { position:relative; background: repeating-linear-gradient(135deg, #e6dcbf 0 11px, #dfd3ae 11px 22px); border:3px solid var(--ink); border-radius:8px; padding:12px 12px 14px; margin-bottom:14px; }
.region-space .region-name { font-family:'Anton',sans-serif; font-size:17px; letter-spacing:0.02em; text-transform:uppercase; margin-bottom:6px; }
.region-control-strip { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px; }
.region-control-chip { display:inline-flex; align-items:center; gap:4px; background:#fff; border:1.5px solid var(--ink); border-radius:999px; padding:2px 9px 2px 6px; font-size:11px; font-family:'JetBrains Mono'; }
.region-control-chip .swatch { width:9px; height:9px; border-radius:50%; border:1px solid var(--ink); }
.cardplay-columns { display:flex; gap:16px; align-items:stretch; }
.cardplay-states, .cardplay-hand { flex:1 1 50%; min-width:280px; max-height:68vh; overflow-y:auto; padding-right:6px; }
.cardplay-states { display:flex; flex-direction:column; gap:12px; }
@media (max-width: 820px) {
  .cardplay-columns { flex-direction:column; }
  .cardplay-states, .cardplay-hand { max-height:none; overflow-y:visible; width:100%; padding-right:0; }
}
.log { font-family:'JetBrains Mono'; font-size:11px; background: var(--ink); color: var(--paper); padding:10px 14px; border-radius:4px; max-height:120px; overflow-y:auto; }
.hand-card { position:relative; width:160px; min-height:222px; flex-shrink:0; border-radius:13px; border:7px solid var(--card-color, var(--ink)); background:var(--card-color, var(--ink)); box-shadow: 2px 2px 0 var(--ink), 6px 6px 0 rgba(36,31,26,0.3); padding:5px; display:flex; flex-direction:column; font-size:11px; }
.hand-card.wide { width:auto; aspect-ratio:auto; flex-direction:row; border-width:0; border-left:9px solid var(--card-color, var(--ink)); border-radius:8px; box-shadow: 3px 3px 0 rgba(36,31,26,0.2); padding:0; }
.hand-card.wide .card-window { border-radius: 0 5px 5px 0; }
.card-window { position:relative; flex:1; background:#fdf8ec; border:1.5px solid var(--ink); border-radius:8px; padding:8px 8px 6px; display:flex; flex-direction:column; overflow:hidden; min-height:0; }
.hand-card .pip { position:absolute; width:20px; height:20px; border-radius:50%; background:var(--card-color, var(--ink)); color:#fff; font-family:'Anton',sans-serif; font-size:11px; display:flex; align-items:center; justify-content:center; border:1.5px solid var(--ink); z-index:2; }
.hand-card .pip.tl { top:5px; left:5px; }
.hand-card .pip.br { bottom:5px; right:5px; transform:rotate(180deg); }
.hand-card .card-title { font-family:'Anton',sans-serif; letter-spacing:0.03em; font-size:13px; color:var(--card-color, var(--ink)); text-align:center; }
.hand-card .card-rule { height:1px; background: repeating-linear-gradient(90deg, var(--ink) 0 4px, transparent 4px 7px); opacity:0.4; margin:4px 0 6px; }
.hand-card .issue-row { padding:3px 5px; border-radius:4px; margin-bottom:3px; position:relative; z-index:1; }
.hand-card .card-watermark { position:absolute; bottom:-6px; right:-4px; font-family:'Anton',sans-serif; font-size:46px; line-height:1; color:var(--card-color, var(--ink)); opacity:0.09; pointer-events:none; z-index:0; }
.tab { padding:8px 12px; cursor:pointer; border-bottom:3px solid transparent; font-family:'Anton'; font-size:12px; letter-spacing:0.03em; }
.tab.active { border-bottom-color: var(--gold); }
select.input { appearance:auto; }
`;

const ColorBadge = ({ color, small }) => (
  <span className="badge" style={{ background: `var(--${color})`, color: "#fff", borderColor: "#241f1a" }}>
    {color}
  </span>
);
const Pin = ({ color, children }) => (
  <div className="pin" style={{ background: color ? `var(--${color})` : "#8a8375" }}>
    {children}
  </div>
);

/* ---------------- SUB-VIEWS ---------------- */

function MiniCard({ color, issues, caption, highlight }) {
  return (
    <div style={{ width: 200 }}>
      <div className="hand-card" style={{ width: 200, "--card-color": `var(--${color})` }}>
        <div className="card-window">
          <span className="pip tl">{color[0]}</span>
          <span className="pip br">{color[0]}</span>
          <div className="card-watermark">{color[0]}</div>
          <div className="card-title">{color}</div>
          <div className="card-rule" />
          {issues.map((it, i) => (
            <div key={i} className="issue-row" style={zoneBlockStyle(it.stance, { outline: highlight === i ? "2px dashed var(--gold)" : "none" })}>
              <b>{i + 1}.</b> {ISSUES[it.issue]} — stance {it.stance} <ZoneTag stance={it.stance} />
            </div>
          ))}
        </div>
      </div>
      {caption && <p style={{ fontSize: 11, textAlign: "center", opacity: 0.8, marginTop: 4 }}>{caption}</p>}
    </div>
  );
}

function HowToPlayModal({ open, onClose }) {
  const [tab, setTab] = useState(0);
  if (!open) return null;
  const sampleIssues = [{ issue: 1, stance: 1 }, { issue: 10, stance: 3 }, { issue: 6, stance: 1 }];
  const playedIssues = [{ issue: 6, stance: 7 }, { issue: 10, stance: 5 }, { issue: 1, stance: 9 }];
  const tabs = ["Anatomy of a Card", "State vs. Candidate", "Tiebreakers", "Minority Catch-Up"];
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(36,31,26,0.7)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={onClose}>
      <div className="soo" style={{ maxWidth: 780, width: "100%", maxHeight: "90vh", overflowY: "auto", padding: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="wrap" style={{ padding: 16 }}>
          <div className="card-panel" style={{ marginBottom: 12 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h2 style={{ margin: 0 }}>How This Deck Works</h2>
              <button className="btn sm outline" onClick={onClose}>Close ✕</button>
            </div>
            <div className="row" style={{ marginTop: 8, borderBottom: "2px solid var(--ink)", paddingBottom: 2 }}>
              {tabs.map((t, i) => (
                <span key={t} className={`tab ${tab === i ? "active" : ""}`} style={{ cursor: "pointer" }} onClick={() => setTab(i)}>{t}</span>
              ))}
            </div>
          </div>

          {tab === 0 && (
            <div className="card-panel">
              <h3 style={{ marginTop: 0 }}>Anatomy of a Card</h3>
              <div className="row" style={{ alignItems: "flex-start", gap: 24 }}>
                <MiniCard color="RED" issues={sampleIssues} highlight={null} />
                <div style={{ flex: 1, fontSize: 13 }}>
                  <p><b>Color:</b> which of the 5 coalitions this card belongs to (RED / BLUE / GREEN / BLACK / YELLOW).</p>
                  <p><b>Position (1, 2, 3):</b> only matters when a <b>State</b> shows this card — it sets which issue is most important. 2nd + 3rd place combined always outweigh 1st, so a State can still flip on its "smaller" issues.</p>
                  <p><b>Stance (1–9):</b> where this side stands on the issue. The zone icon tells you how it's judged:</p>
                  <p style={{ paddingLeft: 12 }}>{zoneIcon.anti} Anti (1–3) — <b>lowest</b> stance wins<br />{zoneIcon.neutral} Neutral (4–6) — <b>closest to 5</b> wins<br />{zoneIcon.pro} Pro (7–9) — <b>highest</b> stance wins</p>
                </div>
              </div>
            </div>
          )}

          {tab === 1 && (
            <div className="card-panel">
              <h3 style={{ marginTop: 0 }}>The Same Card Means Two Different Things</h3>
              <p style={{ fontSize: 13 }}>Every card in the deck can show up two ways — as the State itself, or as a card a candidate plays against it. Same layout, very different job:</p>
              <div className="row" style={{ gap: 24, marginTop: 10, alignItems: "flex-start" }}>
                <MiniCard color="RED" issues={sampleIssues} caption="As a STATE: this sets the board. Issue order = importance. Each stance is the target zone everyone is judged against." />
                <MiniCard color="RED" issues={playedIssues} caption="As a CANDIDATE's play: order doesn't matter here — only which issues match the State. Each stance is where THIS candidate personally stands." />
              </div>
              <div className="divider" />
              <p style={{ fontSize: 13 }}>Worked example using the cards above — State wants Issue 1 (Kale Rights) low (Anti, stance 1), Issue 2 (Alien Asparagus) low (Anti, stance 3), Issue 3 (Corn Maze) low (Anti, stance 1). The candidate played Corn Maze at 7, Alien Asparagus at 5, Kale Rights at 9 — all high, the exact opposite of what this Anti State wants. They'll lose all three issues unless every other candidate plays even higher.</p>
              <div className="divider" />
              <p style={{ fontSize: 13 }}>Every round mints exactly <b>1 ★ Big State</b>, several Medium States, and the rest Small — never five random coin-flips. The Big State is always the round's clear prize; each State shows its tier right at the top so you always know what's actually worth fighting for.</p>
            </div>
          )}

          {tab === 2 && (
            <div className="card-panel">
              <h3 style={{ marginTop: 0 }}>Tiebreakers</h3>
              <p style={{ fontSize: 13 }}>One unified 3-step procedure, used identically whether it's a tie on a single issue or a tie between coalitions for a whole State:</p>
              <p style={{ fontSize: 13 }}><b>1. Number</b> — whoever has the higher qualifying value wins outright. Most ties end here.</p>
              <p style={{ fontSize: 13 }}><b>2. Coalition Color</b> — still tied? Compare colors on the State's own tie order, read around a fixed wheel:</p>
              <div className="row" style={{ justifyContent: "center", margin: "10px 0" }}>
                {TIE_CYCLE.map((c, i) => (
                  <React.Fragment key={c}>
                    <span className="badge" style={{ background: `var(--${c})`, color: "#fff" }}>{c}</span>
                    {i < TIE_CYCLE.length - 1 && <span style={{ opacity: 0.5 }}>›</span>}
                  </React.Fragment>
                ))}
                <span style={{ opacity: 0.5 }}>› (loops back to {TIE_CYCLE[0]})</span>
              </div>
              <p style={{ fontSize: 13 }}>A GREEN State ties off GREEN › YELLOW › BLACK › BLUE › RED. For a State-level tie between coalitions, this is nearly always where it resolves — different coalitions always have different colors.</p>
              <p style={{ fontSize: 13 }}><b>3. Card Color</b> — still tied (teammates sharing a coalition, or identical Chaos colors)? Compare the actual color of the card each tied side played, same wheel.</p>
              <p style={{ fontSize: 13 }}><b>4. Still tied after all three?</b> No winner. The value banks forward — to the same issue slot next round, or the next State in that region for a whole-State deadlock — stacking until someone finally claims it.</p>
              <p style={{ fontSize: 13 }}><b>Independent Rule (step 4, last resort only):</b> if a tie is still unresolved even after Coalition Color and Card Color, a solo (never-merged) candidate in that final knot gets the nod over any coalition. An earlier version made this the very first tiebreak step — simulation showed ties are common enough in play that doing it first dominated the whole game almost entirely, so it's now deliberately the rarest, last-resort step instead.</p>
              <p style={{ fontSize: 13, opacity: 0.8 }}>State-level wins are decided coalition-first: each coalition's combined votes at that State are compared, not individuals. The highest-scoring member of the winning coalition personally takes the token and the credit — if two teammates tie there, Coalition Color can't help (same coalition), so it steps straight to Card Color, then cumulative personal votes as a last resort.</p>
            </div>
          )}

          {tab === 3 && (
            <div className="card-panel">
              <h3 style={{ marginTop: 0 }}>Minority Catch-Up</h3>
              <p style={{ fontSize: 13 }}>Every coalition tied for <b>fewest members</b> gets a standing bonus every round — win or lose, it doesn't matter who's ahead on votes. In a 5-player game that can mean more than one minority at once (e.g. a 2-1-1-1 split has three).</p>
              <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse", marginTop: 6 }}>
                <thead><tr>{["Round", "1", "2", "3", "4", "5"].map((h) => <th key={h} style={{ borderBottom: "2px solid var(--ink)", padding: 4, textAlign: "left" }}>{h}</th>)}</tr></thead>
                <tbody>
                  <tr><td style={{ padding: 4 }}><b>Tokens / member</b></td>{MINORITY_TOKEN_SCHEDULE.map((v, i) => <td key={i} style={{ padding: 4 }}>{v}</td>)}</tr>
                  <tr><td style={{ padding: 4 }}><b>Vote bonus</b></td>{MINORITY_VOTE_BONUS_SCHEDULE.map((v, i) => <td key={i} style={{ padding: 4 }}>{v > 0 ? `+${v}v` : "—"}</td>)}</tr>
                </tbody>
              </table>
              <p style={{ fontSize: 13, marginTop: 10 }}>A minority coalition also needs <b>1 fewer State</b> per region-bonus tier (2/3/4 States instead of 3/4/5 for +4v/+10v/+20v).</p>
              <p style={{ fontSize: 13 }}><b>No graduation:</b> every non-coalition faction keeps getting the catch-up for the rest of the game, win or lose — the coalition is the only faction that never qualifies.</p>
              <div className="divider" />
              <p style={{ fontSize: 13 }}><b>Game Mode:</b> chosen once, at setup. <b>Coalition</b> is everything above. <b>Chaos</b> skips the Consolidation checkpoint entirely — all 5 players stay independent the whole game, and none of the minority mechanics ever come into play.</p>
              <p style={{ fontSize: 13 }}><b>Debate Phase:</b> also toggled at setup, independent of Game Mode. Off means every round skips straight to Card Play.</p>
              <p style={{ fontSize: 13 }}><b>Mulligan:</b> once per Round, during Card Play, you may discard 2 cards from your hand to draw 1 new one — a net loss of 1 card in the moment, refilled by the normal top-up at the start of next Round. A small, bounded way to escape a genuinely bad hand without letting anyone optimize every round.</p>
              <div className="divider" />
              <p style={{ fontSize: 13 }}><b>Debate, in brief:</b> one shared Ballot card is drawn each round — a State is only a legal target if it has at least one matching issue. One shared action is also drawn from a 6-card pool (Swap States, Vote Grab, Lock Out a Candidate, Redraw &amp; Decide, Rally the Base, Token Grab). Exclusive actions go to whoever's lowest in votes first — first to act claims it, nobody else gets a turn. Universal actions give everyone a turn, highest votes first.</p>
              <p style={{ fontSize: 13 }}><b>Cost:</b> free if the State's own color is yours, or if the Region is wide open (nobody's claimed anything there). Otherwise it's tiered by how locked-down the Region already is, on top of a base cost that escalates round by round (1/2/3/4 for Rounds 2-5): the base cost to contest someone with mere advantage there, +1 to break into a Region someone's actually banking control-bonus on, and +2 — the priciest tier — to reinforce a Region <i>you</i> already lead. Acting on your own turf isn't a discount here, it's the most expensive option on the board.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Splash({ onContinue }) {
  return (
    <div className="wrap">
      <div className="card-panel" style={{ maxWidth: 560, margin: "0 auto" }}>
        <h2 style={{ marginTop: 0 }}>New here? Here's the idea.</h2>
        <p style={{ fontSize: 14 }}>You're a vegetable running for President. Four other candidates are too. Whoever ends up with the most votes after 5 rounds wins.</p>

        <div className="divider" />
        <h3 style={{ fontSize: 16 }}>How a round works</h3>
        <ol style={{ fontSize: 14, paddingLeft: 20, lineHeight: 1.6 }}>
          <li><b>5 States open up.</b> Each one wants something different — some want you Anti on an issue, some Pro, some right down the middle.</li>
          <li><b>You have a hand of cards.</b> Each card is a position you could take on 3 issues at once. Play a card at a State if your position there is a good match.</li>
          <li><b>Whoever's closest to what a State wants, wins it.</b> Winning States earns you votes and builds control over that State's Region.</li>
          <li><b>After Round 1</b>, whoever's doing worst can team up with whoever's just above them — that's the only alliance that ever forms, and it's the only time it happens.</li>
          <li><b>After Round 5</b>, most total votes wins. If you ended up in a team, the top vote-getter on that team becomes President — the rest get Cabinet roles.</li>
        </ol>

        <div className="divider" />
        <p style={{ fontSize: 13, opacity: 0.8 }}>There's more underneath this — tiebreaks, a Debate phase, a bit of fraud risk — but you don't need to know it all before you start. The game will prompt you when something needs a decision, and <b>"How to Play"</b> in the top corner has the full details any time you want to check something mid-game.</p>

        <button className="btn gold" style={{ marginTop: 10 }} onClick={onContinue}>Got it — let's play</button>
      </div>
    </div>
  );
}

function Landing({ onEnter, onLocal, onSim }) {
  const [name, setName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode] = useState("create");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const create = async () => {
    if (!name.trim()) return setErr("Enter your name first.");
    setBusy(true);
    const code = roomCodeGen();
    const myId = uid();
    const g = {
      roomCode: code,
      phase: "lobby",
      gameMode: "coalition", // "coalition" | "chaos" — chosen in the lobby before dealing
      players: [{ id: myId, name: name.trim() }],
      log: [`${name.trim()} opened the caucus.`],
    };
    await saveGame(code, g);
    await saveIdentity(code, { playerId: myId, name: name.trim() });
    setBusy(false);
    onEnter(code, myId, name.trim());
  };

  const join = async () => {
    if (!name.trim()) return setErr("Enter your name first.");
    const code = joinCode.trim().toUpperCase();
    if (!code) return setErr("Enter a room code.");
    setBusy(true);
    const g = await loadGame(code);
    if (!g) {
      setBusy(false);
      return setErr("No room found with that code.");
    }
    if (g.phase !== "lobby") {
      setBusy(false);
      return setErr("That caucus has already started.");
    }
    if (g.players.length >= 5) {
      setBusy(false);
      return setErr("That room is full (5 players).");
    }
    const myId = uid();
    g.players.push({ id: myId, name: name.trim() });
    g.log = [...(g.log || []), `${name.trim()} joined the caucus.`];
    await saveGame(code, g);
    await saveIdentity(code, { playerId: myId, name: name.trim() });
    setBusy(false);
    onEnter(code, myId, name.trim());
  };

  return (
    <div className="wrap">
      <div className="grid2">
        <div className="card-panel">
          <h3>Start a Caucus</h3>
          <p style={{ fontSize: 13, opacity: 0.8 }}>Found a new room for 5 players.</p>
          <input className="input" placeholder="Your name" value={mode === "create" ? name : name} onChange={(e) => { setName(e.target.value); setMode("create"); }} style={{ marginBottom: 10 }} />
          <button className="btn" disabled={busy} onClick={create}>Found Caucus</button>
        </div>
        <div className="card-panel">
          <h3>Join a Caucus</h3>
          <p style={{ fontSize: 13, opacity: 0.8 }}>Enter the 5-letter room code a friend gave you.</p>
          <input className="input" placeholder="Your name" value={name} onChange={(e) => { setName(e.target.value); setMode("join"); }} style={{ marginBottom: 8 }} />
          <input className="input mono" placeholder="ROOM CODE" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} style={{ marginBottom: 10 }} />
          <button className="btn gold" disabled={busy} onClick={join}>Join Caucus</button>
        </div>
      </div>
      {err && <div className="card-panel" style={{ borderColor: "#a6362c", color: "#a6362c" }}>{err}</div>}
      <div className="card-panel" style={{ borderStyle: "dashed" }}>
        <h3>Practice Locally</h3>
        <p style={{ fontSize: 13, opacity: 0.8 }}>One device, no room code. Fill empty seats with CPU candidates to test the rules solo, or pass the device around for local hotseat play.</p>
        <button className="btn outline" onClick={onLocal}>Set Up a Local Game</button>
      </div>
      <div className="card-panel" style={{ borderStyle: "dashed" }}>
        <h3>Run Simulations</h3>
        <p style={{ fontSize: 13, opacity: 0.8 }}>Fast-forward through many full 5-bot games back to back and see aggregate stats — good for stress-testing balance.</p>
        <button className="btn outline" onClick={onSim}>Open Sim Mode</button>
      </div>
    </div>
  );
}

function LocalSetup({ onStart }) {
  const [you, setYou] = useState("You");
  const [gameMode, setGameMode] = useState("coalition");
  const [debateOn, setDebateOn] = useState(true);
  const [seats, setSeats] = useState([
    { type: "bot", name: BOT_NAMES[0] },
    { type: "bot", name: BOT_NAMES[1] },
    { type: "bot", name: BOT_NAMES[2] },
    { type: "bot", name: BOT_NAMES[3] },
  ]);
  const updateSeat = (i, patch) => setSeats(seats.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  const start = () => {
    const players = [
      { id: uid(), name: you.trim() || "You", isBot: false },
      ...seats.map((s, i) => ({
        id: uid(),
        name: s.type === "bot" ? s.name : s.name?.trim() || `Player ${i + 2}`,
        isBot: s.type === "bot",
      })),
    ];
    onStart(players, gameMode === "chaos", !debateOn);
  };
  return (
    <div className="wrap">
      <div className="card-panel">
        <h2>Set Up a Local Game</h2>
        <p style={{ fontSize: 13, opacity: 0.85 }}>One device, five seats. Mix CPU bots and local humans however you like — great for testing the rules solo.</p>
        <label>Your name:</label>
        <input className="input" value={you} onChange={(e) => setYou(e.target.value)} style={{ marginBottom: 12 }} />
        <h3 style={{ fontSize: 16, marginBottom: 6 }}>Game Mode</h3>
        <div className="row" style={{ marginBottom: 6 }}>
          <button className={`btn sm ${gameMode === "coalition" ? "gold" : "outline"}`} onClick={() => setGameMode("coalition")}>Coalition — merge after Round 1</button>
          <button className={`btn sm ${gameMode === "chaos" ? "gold" : "outline"}`} onClick={() => setGameMode("chaos")}>Chaos — 5 independents, no merge, ever</button>
        </div>
        <p style={{ fontSize: 12, opacity: 0.7, marginTop: -2, marginBottom: 12 }}>{gameMode === "chaos" ? "Everyone stays their own campaign the whole game — no Consolidation checkpoint, no minority catch-up." : "Last place rolls up after Round 1; the resulting minority factions get an ongoing catch-up bonus."}</p>
        <h3 style={{ fontSize: 16, marginBottom: 6 }}>Debate Phase</h3>
        <div className="row" style={{ marginBottom: 6 }}>
          <button className={`btn sm ${debateOn ? "gold" : "outline"}`} onClick={() => setDebateOn(true)}>Debate On</button>
          <button className={`btn sm ${!debateOn ? "gold" : "outline"}`} onClick={() => setDebateOn(false)}>Debate Off</button>
        </div>
        <p style={{ fontSize: 12, opacity: 0.7, marginTop: -2, marginBottom: 12 }}>{debateOn ? "Rounds 2-5 open with a Debate phase before Card Play." : "Every round skips straight to Card Play — no Debate deck, no rank-based token costs."}</p>
        {seats.map((s, i) => (
          <div className="row" key={i} style={{ marginBottom: 8 }}>
            <span style={{ width: 60, fontSize: 13 }}>Seat {i + 2}:</span>
            <select className="input" style={{ width: 150 }} value={s.type} onChange={(e) => updateSeat(i, { type: e.target.value })}>
              <option value="bot">CPU Bot</option>
              <option value="human">Local Human</option>
            </select>
            {s.type === "human" ? (
              <input className="input" style={{ width: 160 }} placeholder={`Player ${i + 2} name`} value={s.name === BOT_NAMES[i] ? "" : s.name} onChange={(e) => updateSeat(i, { name: e.target.value })} />
            ) : (
              <span style={{ fontStyle: "italic", opacity: 0.8 }} title={botPersonality(s.name).label}>{s.name} <span style={{ fontSize: 11, opacity: 0.7 }}>— {botPersonality(s.name).label.split(" — ")[0]}</span></span>
            )}
          </div>
        ))}
        <div className="divider" />
        <button className="btn gold" onClick={start}>Deal Hands & Start</button>
      </div>
    </div>
  );
}

function PassScreen({ pending, onReveal, label }) {
  return (
    <div className="wrap">
      <div className="card-panel" style={{ textAlign: "center" }}>
        <h3>Pass the Device</h3>
        <p style={{ opacity: 0.8 }}>{label || "This step is private. Hand the device to the candidate below, then reveal."}</p>
        <div className="row" style={{ justifyContent: "center" }}>
          {pending.map((p) => (
            <button key={p.id} className="btn gold" onClick={() => onReveal(p.id)}>I am {p.name} — Show My Screen</button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Lobby({ game, myId, isHost, mutate }) {
  const slots = [...game.players, ...Array(Math.max(0, 5 - game.players.length)).fill(null)];
  const openSeats = 5 - game.players.length;
  const gameMode = game.gameMode || "coalition";
  const setGameMode = (m) => mutate((g) => { g.gameMode = m; return g; });
  const debateOn = game.debateOn !== false;
  const setDebateOn = (v) => mutate((g) => { g.debateOn = v; return g; });
  const begin = () => mutate((g) => {
    const dealt = dealNewGame(g.roomCode, g.players, (g.gameMode || "coalition") === "chaos", g.debateOn === false);
    startRound(dealt);
    return dealt;
  });
  const addBot = () => mutate((g) => {
    if (g.players.length >= 5) return g;
    const usedNames = new Set(g.players.map((p) => p.name));
    const botName = BOT_NAMES.find((n) => !usedNames.has(n)) || `CPU ${g.players.length + 1}`;
    g.players.push({ id: uid(), name: botName, isBot: true });
    pushLog(g, `${botName} (CPU) joins the caucus.`);
    return g;
  });
  const fillWithBots = () => mutate((g) => {
    const usedNames = new Set(g.players.map((p) => p.name));
    while (g.players.length < 5) {
      const botName = BOT_NAMES.find((n) => !usedNames.has(n)) || `CPU ${g.players.length + 1}`;
      usedNames.add(botName);
      g.players.push({ id: uid(), name: botName, isBot: true });
    }
    pushLog(g, "Remaining seats filled with CPU candidates.");
    return g;
  });
  return (
    <div className="wrap">
      <div className="card-panel">
        <h2>The Caucus Room</h2>
        <p>Room code: <span className="mono" style={{ fontWeight: 700, fontSize: 18 }}>{game.roomCode}</span> — share it with the other candidates, or fill empty seats with CPU bots below.</p>
        <div className="divider" />
        <div className="row">
          {slots.map((p, i) => (
            <div className="row" key={i} style={{ gap: 8 }}>
              <Pin color={p?.isBot ? "GREEN" : null}>{i + 1}</Pin>
              <span>{p ? p.name + (p.id === myId ? " (you)" : p.isBot ? " (CPU)" : "") : "Empty seat"}</span>
              {p?.isBot && <span style={{ fontSize: 11, opacity: 0.6 }}>— {botPersonality(p.name).label.split(" — ")[0]}</span>}
            </div>
          ))}
        </div>
        <div className="divider" />
        <h3 style={{ fontSize: 16, marginBottom: 6 }}>Game Mode</h3>
        <div className="row" style={{ marginBottom: 10 }}>
          <button className={`btn sm ${gameMode === "coalition" ? "gold" : "outline"}`} disabled={!isHost} onClick={() => setGameMode("coalition")}>Coalition — merge after Round 1</button>
          <button className={`btn sm ${gameMode === "chaos" ? "gold" : "outline"}`} disabled={!isHost} onClick={() => setGameMode("chaos")}>Chaos — 5 independents, no merge, ever</button>
        </div>
        <p style={{ fontSize: 12, opacity: 0.7, marginTop: -4 }}>{gameMode === "chaos" ? "Everyone stays their own campaign the whole game — no Consolidation checkpoint, no minority catch-up." : "Last place rolls up after Round 1; the resulting minority factions get an ongoing catch-up bonus."}{!isHost && " (only the Chair can change this)"}</p>
        <h3 style={{ fontSize: 16, marginBottom: 6, marginTop: 10 }}>Debate Phase</h3>
        <div className="row" style={{ marginBottom: 10 }}>
          <button className={`btn sm ${debateOn ? "gold" : "outline"}`} disabled={!isHost} onClick={() => setDebateOn(true)}>Debate On</button>
          <button className={`btn sm ${!debateOn ? "gold" : "outline"}`} disabled={!isHost} onClick={() => setDebateOn(false)}>Debate Off</button>
        </div>
        <p style={{ fontSize: 12, opacity: 0.7, marginTop: -4 }}>{debateOn ? "Rounds 2-5 open with a Debate phase before Card Play." : "Every round skips straight to Card Play — no Debate deck, no rank-based token costs."}{!isHost && " (only the Chair can change this)"}</p>
        <div className="divider" />
        {openSeats > 0 && isHost && (
          <div className="row" style={{ marginBottom: 10 }}>
            <button className="btn outline" onClick={addBot}>Add 1 CPU Candidate</button>
            <button className="btn outline" onClick={fillWithBots}>Fill Remaining {openSeats} Seat{openSeats === 1 ? "" : "s"} with CPUs</button>
          </div>
        )}
        {openSeats > 0 && <p style={{ opacity: 0.8 }}>Waiting for {openSeats} more candidate(s)… or add CPU bots to start now.</p>}
        {openSeats === 0 && isHost && <button className="btn gold" onClick={begin}>Begin the Campaign — Deal Hands</button>}
        {openSeats === 0 && !isHost && <p>Waiting for the Chair to deal hands…</p>}
      </div>
    </div>
  );
}

function colorCounts(hand) {
  const c = {};
  hand.forEach((id) => { const col = DECK_MAP[id].color; c[col] = (c[col] || 0) + 1; });
  return c;
}

/* ---------------- CPU BOT LOGIC (local practice mode) ---------------- */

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

function botPlayCards(g, seatId) {
  const p = g.players.find((pl) => pl.id === seatId);
  if (!p || g.submitted?.[seatId]) return;
  const style = botPersonality(p.name).style;
  // "region" style: prefer States in Regions this coalition already has
  // banked wins in, to concentrate toward a control-bonus threshold
  // instead of spreading thin. "safe" style: only ever commit to
  // clearly-strong plays, holding weaker cards for a better round.
  const regionWinCounts = {};
  if (style === "region" && p.coalition) {
    g.regionHistory.forEach((h) => { if (h.color === p.coalition) regionWinCounts[h.region] = (regionWinCounts[h.region] || 0) + 1; });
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
  p.hand.forEach((cid) => {
    const sid = assign[cid];
    if (!sid) return;
    const gs = g.states.find((x) => x.id === sid);
    gs.plays[seatId] = { cardId: cid, adjustments: {} };
    p.played = [...new Set([...(p.played || []), DECK_MAP[cid].color])];
  });
  p.hand = p.hand.filter((cid) => !assign[cid]);
  g.submitted = { ...(g.submitted || {}), [seatId]: true };
  pushLog(g, `${p.name} (CPU) locks in plays (${usedCards.size} card${usedCards.size === 1 ? "" : "s"}).`);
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

function runSimGame(noMerge) {
  const players = BOT_NAMES.map((n) => ({ id: uid(), name: n, isBot: true }));
  const g = dealNewGame("SIM", players);
  g.phase = "round";
  startRound(g);
  g.leaderTrajectory = [];
  let safety = 0;
  while (safety++ < 30) {
    g.stage = "cardplay";
    if (!g.cardPlayStartedAt) g.cardPlayStartedAt = Date.now();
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

function runSims(n, noMerge) {
  const games = [];
  for (let i = 0; i < n; i++) games.push(runSimGame(noMerge));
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

function SimPanel() {
  const [count, setCount] = useState(100);
  const [noMerge, setNoMerge] = useState(false);
  const [running, setRunning] = useState(false);
  const [stats, setStats] = useState(null);

  const run = () => {
    setRunning(true);
    setStats(null);
    setTimeout(() => {
      const s = runSims(count, noMerge);
      setStats(s);
      setRunning(false);
    }, 30);
  };

  return (
    <div className="wrap">
      <div className="card-panel">
        <h2>Simulation Mode</h2>
        <p style={{ fontSize: 13, opacity: 0.85 }}>Runs full 5-bot games headlessly (no UI, no pass screens) and reports aggregate stats. Good for spotting balance issues fast.</p>
        <div className="row" style={{ marginBottom: 10 }}>
          <select className="input" style={{ width: 140 }} value={count} onChange={(e) => setCount(Number(e.target.value))}>
            <option value={20}>20 games</option>
            <option value={50}>50 games</option>
            <option value={100}>100 games</option>
            <option value={250}>250 games</option>
          </select>
          <button className="btn gold" disabled={running} onClick={run}>{running ? "Running…" : "Run Simulations"}</button>
        </div>
        <label className="row" style={{ marginBottom: 10, fontSize: 13 }}>
          <input type="checkbox" checked={noMerge} onChange={(e) => setNoMerge(e.target.checked)} />
          Pure Chaos comparison — skip Consolidation entirely, all 5 players stay independent the whole game
        </label>
        {stats && (
          <div>
            <div className="divider" />
            <p><b>{stats.n}</b> games simulated{stats.noMerge ? " (Pure Chaos — no merge)" : ""}.</p>
            <p>Solo (never-merged) winner: <b>{(stats.soloWinRate * 100).toFixed(1)}%</b> of games</p>
            <p>Average surviving factions at game end: <b>{stats.avgFinalFactionCount.toFixed(2)}</b> (out of 5 starting Independent)</p>
            <p>Average winning margin (1st vs 2nd place): <b>{stats.avgMargin.toFixed(1)}v</b></p>
            <p>Average winner/President personal votes: <b>{stats.avgPresidentVotes.toFixed(1)}v</b></p>
            <h4 style={{ margin: "10px 0 4px" }}>Who actually wins</h4>
            <p style={{ fontSize: 13 }}>Winner was ever the sole leader: <b>{(stats.leaderWinRate * 100).toFixed(1)}%</b> of games</p>
            <p style={{ fontSize: 13 }}>Winner was ever forced to roll up from last place: <b>{(stats.underdogWinRate * 100).toFixed(1)}%</b> of games</p>
            <p style={{ fontSize: 13, opacity: 0.7 }}>Neither (joined a leader without ever leading or rolling up): {(stats.neitherWinRate * 100).toFixed(1)}% — note these can overlap across a merged coalition, so the three won't necessarily sum to 100%.</p>
            {!stats.noMerge ? (
              <>
                <h4 style={{ margin: "10px 0 4px" }}>Win rate by pre-merge standing (mutually exclusive, sums to ~100%)</h4>
                <p style={{ fontSize: 13 }}>1st place (stayed solo): <b>{(stats.rank1WinRate * 100).toFixed(1)}%</b></p>
                <p style={{ fontSize: 13 }}>2nd place (stayed solo): <b>{(stats.rank2WinRate * 100).toFixed(1)}%</b></p>
                <p style={{ fontSize: 13 }}>3rd place (stayed solo): <b>{(stats.rank3WinRate * 100).toFixed(1)}%</b></p>
                <p style={{ fontSize: 13 }}>The merged Coalition (4th + 5th): <b>{(stats.coalitionWinRate * 100).toFixed(1)}%</b></p>
                <p style={{ fontSize: 12, opacity: 0.6 }}>Since exactly one merge ever happens, every player ends up in exactly one of these four groups — a "fair share by headcount" baseline would be ~20% each for 1st/2nd/3rd and ~40% for the Coalition (2 of 5 starting players).</p>
                <h4 style={{ margin: "10px 0 4px" }}>States won per game, by bucket (out of 25 total)</h4>
                <p style={{ fontSize: 12, opacity: 0.75 }}>Raw State-win count, not vote value — a State win is credited once to whichever faction wins it, regardless of headcount, so fair share is 25 States ÷ 4 factions = <b>6.25 each</b>, not scaled by coalition size. This checks whether one bucket is winning more individual State contests outright, separate from whether they happened to win bigger ones.</p>
                {stats.avgStateWinsByBucket && (
                  <>
                    <p style={{ fontSize: 13 }}>1st place: <b>{stats.avgStateWinsByBucket.rank1.toFixed(2)}</b> States/game</p>
                    <p style={{ fontSize: 13 }}>2nd place: <b>{stats.avgStateWinsByBucket.rank2.toFixed(2)}</b> States/game</p>
                    <p style={{ fontSize: 13 }}>3rd place: <b>{stats.avgStateWinsByBucket.rank3.toFixed(2)}</b> States/game</p>
                    <p style={{ fontSize: 13 }}>Coalition: <b>{stats.avgStateWinsByBucket.coalition.toFixed(2)}</b> States/game</p>
                  </>
                )}
                <h4 style={{ margin: "10px 0 4px" }}>Who's leading, round by round</h4>
                <p style={{ fontSize: 12, opacity: 0.75 }}>% of games each bucket holds the vote lead at the end of that round — not who wins, just who's ahead in the moment.</p>
                <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse", marginTop: 6 }}>
                  <thead><tr>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4, textAlign: "left" }}>Round</th>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4 }}>1st</th>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4 }}>2nd</th>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4 }}>3rd</th>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4 }}>Coalition</th>
                  </tr></thead>
                  <tbody>
                    {stats.leaderByRound.map((row, i) => (
                      <tr key={i}>
                        <td style={{ padding: 4 }}>{i + 1}</td>
                        <td style={{ padding: 4, textAlign: "center" }}>{((row.rank1 || 0) * 100).toFixed(0)}%</td>
                        <td style={{ padding: 4, textAlign: "center" }}>{((row.rank2 || 0) * 100).toFixed(0)}%</td>
                        <td style={{ padding: 4, textAlign: "center" }}>{((row.rank3 || 0) * 100).toFixed(0)}%</td>
                        <td style={{ padding: 4, textAlign: "center" }}>{((row.coalition || 0) * 100).toFixed(0)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p style={{ fontSize: 13, marginTop: 6 }}>Average number of times the lead actually changes hands per game: <b>{stats.avgLeadChanges.toFixed(2)}</b></p>
              </>
            ) : (
              <>
                <h4 style={{ margin: "10px 0 4px" }}>Win rate by Round 1 finishing rank (Pure Chaos — no merge at all)</h4>
                <p style={{ fontSize: 12, opacity: 0.75 }}>Fair share with 5 always-independent players would be 20% each. This isolates whether an early lead alone predicts the winner, with the coalition asymmetry removed entirely.</p>
                {stats.chaosRankWinRates && stats.chaosRankWinRates.map((rate, i) => (
                  <p key={i} style={{ fontSize: 13 }}>Round 1 rank {i + 1}: <b>{(rate * 100).toFixed(1)}%</b></p>
                ))}
                <h4 style={{ margin: "10px 0 4px" }}>States won per game, by Round 1 rank (out of 25 total)</h4>
                <p style={{ fontSize: 12, opacity: 0.75 }}>Raw State-win count, not vote value — fair share would be 5.0 each. This checks whether one rank is winning more individual State contests outright, separate from whether they happened to win bigger ones.</p>
                {stats.avgChaosStateWinsByRank && stats.avgChaosStateWinsByRank.map((v, i) => (
                  <p key={i} style={{ fontSize: 13 }}>Round 1 rank {i + 1}: <b>{v.toFixed(2)}</b> States/game</p>
                ))}
                <h4 style={{ margin: "10px 0 4px" }}>Who's leading, round by round</h4>
                <p style={{ fontSize: 12, opacity: 0.75 }}>% of games each Round 1 rank holds the vote lead at the end of that round — not who wins, just who's ahead in the moment.</p>
                <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse", marginTop: 6 }}>
                  <thead><tr>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4, textAlign: "left" }}>Round</th>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4 }}>1st</th>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4 }}>2nd</th>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4 }}>3rd</th>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4 }}>4th</th>
                    <th style={{ borderBottom: "2px solid var(--ink)", padding: 4 }}>5th</th>
                  </tr></thead>
                  <tbody>
                    {stats.leaderByRound.map((row, i) => (
                      <tr key={i}>
                        <td style={{ padding: 4 }}>{i + 1}</td>
                        <td style={{ padding: 4, textAlign: "center" }}>{((row.rank1 || 0) * 100).toFixed(0)}%</td>
                        <td style={{ padding: 4, textAlign: "center" }}>{((row.rank2 || 0) * 100).toFixed(0)}%</td>
                        <td style={{ padding: 4, textAlign: "center" }}>{((row.rank3 || 0) * 100).toFixed(0)}%</td>
                        <td style={{ padding: 4, textAlign: "center" }}>{((row.rank4 || 0) * 100).toFixed(0)}%</td>
                        <td style={{ padding: 4, textAlign: "center" }}>{((row.rank5 || 0) * 100).toFixed(0)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p style={{ fontSize: 13, marginTop: 6 }}>Average number of times the lead actually changes hands per game: <b>{stats.avgLeadChanges.toFixed(2)}</b></p>
              </>
            )}
            <h4 style={{ margin: "10px 0 4px" }}>Where the winning score came from</h4>
            <p style={{ fontSize: 12, opacity: 0.75 }}>Average breakdown of the winning coalition's final score — exhaustive and non-overlapping, sums to the total.</p>
            {(() => {
              const total = stats.avgPersonalVotes + stats.avgCoalitionVotes + stats.avgTokenVotes + stats.avgRegionVotes;
              const pct = (v) => (total > 0 ? ((v / total) * 100).toFixed(0) : "0");
              return (
                <>
                  <p style={{ fontSize: 13 }}>President's own issue votes: <b>{stats.avgPersonalVotes.toFixed(1)}v</b> ({pct(stats.avgPersonalVotes)}%)</p>
                  <p style={{ fontSize: 13 }}>Rest of coalition's issue votes: <b>{stats.avgCoalitionVotes.toFixed(1)}v</b> ({pct(stats.avgCoalitionVotes)}%)</p>
                  <p style={{ fontSize: 13 }}>Leftover tokens converted: <b>{stats.avgTokenVotes.toFixed(1)}v</b> ({pct(stats.avgTokenVotes)}%)</p>
                  <p style={{ fontSize: 13 }}>Regional control bonus: <b>{stats.avgRegionVotes.toFixed(1)}v</b> ({pct(stats.avgRegionVotes)}%)</p>
                  <p style={{ fontSize: 12, opacity: 0.6 }}>Total: {total.toFixed(1)}v</p>
                </>
              );
            })()}
            <h4 style={{ margin: "10px 0 4px" }}>Winning color rate</h4>
            <div className="row">
              {Object.entries(stats.colorWins).sort((a, b) => b[1] - a[1]).map(([c, n]) => (
                <span key={c} className="badge" style={{ background: `var(--${c})`, color: "#fff" }}>{c}: {n} ({((n / stats.n) * 100).toFixed(0)}%)</span>
              ))}
            </div>
            <h4 style={{ margin: "10px 0 4px" }}>Regional bonus tier hits (across all regions/games)</h4>
            <p style={{ fontSize: 13 }}>+4v (3 states): {stats.regionTierHits[4] || 0} · +10v (4 states): {stats.regionTierHits[10] || 0} · +20v (5 states): {stats.regionTierHits[20] || 0}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function HandGrid({ ids }) {
  return (
    <div className="row">
      {ids.map((id) => {
        const c = DECK_MAP[id];
        return (
          <div key={id} className="hand-card" style={{ "--card-color": `var(--${c.color})` }}>
            <div className="card-window">
              <span className="pip tl">{c.color[0]}</span>
              <span className="pip br">{c.color[0]}</span>
              <div className="card-watermark">{c.color[0]}</div>
              <div className="card-title">{c.color}</div>
              <div className="card-rule" />
              {c.issues.map((it, i) => (
                <div key={i} className="issue-row" style={{ ...zoneBlockStyle(it.stance), display: "flex", alignItems: "center", gap: 6 }}>
                  <span className="mono" style={{ fontSize: 17, fontWeight: 700, color: zoneColor[zoneOf(it.stance)], lineHeight: 1, minWidth: 18, textAlign: "center" }}>{it.stance}</span>
                  <span><ZoneTag stance={it.stance} /> {ISSUES[it.issue]}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EventBanner({ game }) {
  const ev = game.event;
  const mb = game.minorityBonuses || [];
  const eligible = game.minorityColors || [];
  return (
    <div>
      {ev && (
        <div className="card-panel" style={{ background: "var(--navy)", color: "#fff" }}>
          <div style={{ fontSize: 10, opacity: 0.6, letterSpacing: "0.08em" }}>EVENT DECK</div>
          <h3 style={{ margin: 0 }}>Round {game.round} — {ev.name}</h3>
          <p style={{ fontSize: 13, marginTop: 8, opacity: 0.9 }}>{ev.desc}{ev.targetRegion ? ` (${ev.targetRegion})` : ""}</p>
        </div>
      )}
      {eligible.length > 0 && (
        <div className="card-panel" style={{ background: "var(--gold)", color: "var(--ink)" }}>
          <div style={{ fontSize: 10, opacity: 0.6, letterSpacing: "0.08em" }}>MINORITY CATCH-UP (every non-coalition faction, escalates every round, lasts the whole game)</div>
          <p style={{ margin: 0, fontSize: 13 }}>
            {eligible.map((c) => <ColorBadge key={c} color={c} />)} {eligible.length > 1 ? "are" : "is"} this round's minorit{eligible.length > 1 ? "ies" : "y"} — <b>{mb.length ? `+${mb[0].bonus}v` : "no vote bonus yet"}</b> on every issue won.
          </p>
        </div>
      )}
    </div>
  );
}

function StateIssueList({ state, editableIdx, onPick, carryover, myColor, event, assignedCard }) {
  const hierarchy = hierarchyForState(state);
  const weights = state.weights || WEIGHTS;
  const myRank = myColor ? hierarchy.indexOf(myColor) : -1;
  const zoneBonusEvent = event?.type === "voteBonusZone" ? event : null;
  const coveredIssueIds = assignedCard ? new Set(assignedCard.issues.map((ci) => ci.issue)) : null;
  return (
    <div className="hand-card" style={{ "--card-color": `var(--${state.color})`, width: "100%", minHeight: 0, outline: assignedCard ? "4px solid #2f7d4f" : "none", outlineOffset: 2 }}>
      {assignedCard && (
        <div style={{
          position: "absolute", top: -12, right: -12, width: 34, height: 34, borderRadius: "50%",
          background: "#2f7d4f", border: "2.5px solid var(--ink)", color: "#fff", fontSize: 20, fontWeight: 700,
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 6,
        }} title={`A ${assignedCard.color} card is assigned here`}>✓</div>
      )}
      <div className="card-window" style={assignedCard ? { background: "linear-gradient(#fdf8ec, #fdf8ec), linear-gradient(rgba(47,125,79,0.12), rgba(47,125,79,0.12))", backgroundBlendMode: "normal" } : undefined}>
        <span className="pip tl">{state.color[0]}</span>
        <span className="pip br">{state.color[0]}</span>
        <div className="card-watermark">{state.color[0]}</div>
        <div className="row" style={{ marginBottom: 6, paddingLeft: 22 }}>
          <span className="card-title" style={{ fontSize: 14 }}>{state.color} State</span>
          {state.tier && (
            <span className="badge" style={{ background: state.tier === "big" ? "var(--gold)" : "#fff", color: "var(--ink)", border: "2px solid var(--ink)" }}>
              {TIER_LABEL[state.tier]}
            </span>
          )}
          {assignedCard && <span className="badge" style={{ background: "#2f7d4f", color: "#fff" }}>✓ {assignedCard.color} card assigned</span>}
        </div>
        <div style={{ fontSize: 11, opacity: 0.75, marginBottom: 6 }}>Tie order: {hierarchy.join(" > ")}</div>
        {myRank >= 0 && (() => {
          const { beats, losesTo } = wheelTiebreakInfo(myColor, state);
          return (
            <div style={{
              fontSize: 12, fontWeight: 700, marginBottom: 6, padding: "5px 8px", borderRadius: 4,
              background: myRank === 0 ? "var(--gold)" : myRank === hierarchy.length - 1 ? "#f6d9d5" : "#eee",
              color: "var(--ink)",
            }}>
              <div style={{ marginBottom: 2 }}>{myRank === 0 ? "⚡" : myRank === hierarchy.length - 1 ? "⚠" : "•"} Tiebreaker 1 — Candidate Color</div>
              <div style={{ fontWeight: 400, fontSize: 11 }}>You beat: {colorList(beats)}. You lose to: {colorList(losesTo)}.</div>
            </div>
          );
        })()}
        {state.issues.map((it, idx) => {
          const carry = carryover?.[idx] || 0;
          const struck = state.removedIssueIdx === idx;
          const eventHit = zoneBonusEvent && zoneOf(it.stance) === zoneBonusEvent.zone;
          const isPicked = editableIdx === idx;
          const covered = coveredIssueIds && coveredIssueIds.has(it.issue);
          return (
            <div key={idx} className="issue-pill" style={zoneBlockStyle(it.stance, {
              opacity: struck ? 0.55 : 1,
              display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6,
              outline: covered ? "2.5px solid #2f7d4f" : isPicked ? "2px solid var(--gold)" : eventHit ? "2px solid var(--gold)" : struck ? "2px solid #a6362c" : "none",
              background: covered ? "rgba(47,125,79,0.16)" : struck ? "rgba(166,54,44,0.14)" : undefined,
            })}>
              <span>
                <b>{idx + 1}.</b> {ISSUES[it.issue]} <span className="mono" style={{ opacity: 0.75 }}>({it.stance})</span> <span style={{ opacity: 0.7 }}>(<ZoneTag stance={it.stance} showLabel />, worth {weights[idx]}v{carry > 0 ? ` +${carry} carryover = ${weights[idx] + carry}v` : ""})</span>
                {state.locked[idx] && <span className="mono" style={{ color: "#a6362c" }}> LOCKED</span>}
                {struck && <span className="badge" style={{ background: "#a6362c", color: "#fff", marginLeft: 6 }}>✕ STRUCK FROM RECORD</span>}
                {eventHit && <span className="badge" style={{ background: "var(--gold)", color: "var(--ink)", marginLeft: 6 }}>⭐ {event.name}: +{event.bonus}v</span>}
                {covered && <span className="badge" style={{ background: "#2f7d4f", color: "#fff", marginLeft: 6 }}>✓ your card covers this</span>}
              </span>
              {onPick && (
                <button className={`btn sm ${isPicked ? "gold" : "outline"}`} style={{ padding: "1px 8px", fontSize: 10, flexShrink: 0 }} onClick={() => onPick(idx)}>
                  {isPicked ? "✓ Focused" : "🎯 Focus"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RegionControlStrip({ game, region }) {
  const breakdown = regionBreakdown(game)[region] || {};
  const entries = Object.entries(breakdown).sort((a, b) => b[1].count - a[1].count);
  if (entries.length === 0) {
    return <p style={{ fontSize: 11, opacity: 0.6, margin: "2px 0 8px" }}>No States claimed here yet this game.</p>;
  }
  return (
    <div className="region-control-strip">
      {entries.map(([color, d]) => (
        <span key={color} className="region-control-chip">
          <span className="swatch" style={{ background: `var(--${color})` }} />
          {color} × {d.count}
        </span>
      ))}
    </div>
  );
}

function RegionSpace({ game, region, children }) {
  const ev = game.event;
  const isTargeted = ev?.targetRegion === region;
  // Simplified from an earlier version that stacked a shadow ring on top of
  // a second competing background texture — looked cluttered against the
  // Region Space's own existing border and stripe pattern. Just recolor
  // the existing border instead; the badge below does the explaining.
  const eventStyle = isTargeted
    ? { borderColor: ev.type === "doubleRegion" ? "var(--gold)" : "var(--navy)", borderWidth: 4 }
    : {};
  return (
    <div className="region-space" style={eventStyle}>
      <div className="row" style={{ alignItems: "flex-start", gap: 12, marginBottom: 8 }}>
        <div style={{ flex: 1 }}>
          <div className="region-name">{region}</div>
          {isTargeted && (
            <div className="badge" style={{ background: ev.type === "doubleRegion" ? "var(--gold)" : "var(--navy)", color: ev.type === "doubleRegion" ? "var(--ink)" : "#fff", marginBottom: 4 }}>
              {ev.type === "doubleRegion" ? `⭐ ${ev.name} — States here count double toward control` : `❄ ${ev.name} — no Debate action may target here`}
            </div>
          )}
          <RegionControlStrip game={game} region={region} />
        </div>
        <RegionControlBar game={game} region={region} width={104} />
      </div>
      {children}
    </div>
  );
}

function DebatePanel({ game, myId, mutate }) {
  const me = game.players.find((p) => p.id === myId);
  const def = DEBATE_MAP[game.debateActionId];
  const order = debateOrder(game);
  const turnPlayer = order[game.debateTurnIdx];
  const isMyTurn = !game.debateResolved && turnPlayer?.id === myId;
  const ballotCard = game.debateBallotCard;
  const eligible = eligibleStates(game);
  const eligibleIdx = eligible.map((s) => game.states.indexOf(s));

  // CPU turn during Debate. "Active" personalities (see BOT_PERSONALITIES)
  // engage with the 3 simple, low-risk actions (Vote Grab, Token Grab,
  // Rally the Base) when they're drawn — genuinely taking the action, not
  // just passing. The 3 board-altering actions (Swap States, Lock Out,
  // Redraw & Decide) are still a pass for every bot, "active" included —
  // building real bot judgement for board-reshaping moves is a much
  // bigger lift than this pass covers, so it's scoped out on purpose
  // rather than bolted on half-working.
  useEffect(() => {
    if (game.debateResolved || !turnPlayer?.isBot) return;
    const t = setTimeout(() => mutate((g) => {
      const ord = debateOrder(g);
      const p = ord[g.debateTurnIdx];
      if (p?.id !== turnPlayer.id || g.debateResolved) return g;
      const def = DEBATE_MAP[g.debateActionId];
      const isActive = botPersonality(p.name).debate === "active";
      const simple = isActive && def && (def.id === "votegrab" || def.id === "tokengrab" || def.id === "rally");
      if (simple) {
        if (def.id === "votegrab") {
          p.personalVotes += 3;
          if (p.coalition) g.coalitions[p.coalition].total = (g.coalitions[p.coalition].total || 0) + 3;
          pushLog(g, `${p.name} (CPU) uses Vote Grab — +3v, free.`);
        } else if (def.id === "tokengrab") {
          p.tokens += 1;
          pushLog(g, `${p.name} (CPU) uses Token Grab — +1 token, free.`);
        } else if (def.id === "rally") {
          const myState = g.states.find((s) => s.plays[p.id]);
          if (myState) {
            const cost = debateActionCost(g, p, myState);
            if (p.tokens >= cost) {
              p.tokens -= cost;
              myState.rallyColor = p.coalition || null;
              pushLog(g, `${p.name} (CPU) rallies the base at ${myState.region} (cost ${cost} token${cost === 1 ? "" : "s"}).`);
            }
          }
        }
        if (def.category === "exclusive") g.debateResolved = true;
        else { g.debateTurnIdx += 1; if (g.debateTurnIdx >= ord.length) g.debateResolved = true; }
        return g;
      }
      pushLog(g, `${p.name} (CPU) passes on Debate.`);
      g.debateTurnIdx += 1;
      if (g.debateTurnIdx >= ord.length) g.debateResolved = true;
      return g;
    }), 500);
    return () => clearTimeout(t);
  }, [game.debateResolved, turnPlayer && turnPlayer.id, mutate]);

  const [stateIdx, setStateIdx] = useState(eligibleIdx[0] ?? 0);
  const [otherStateIdx, setOtherStateIdx] = useState(eligibleIdx[1] ?? eligibleIdx[0] ?? 0);
  const [color, setColor] = useState("");
  const [drawnReplacement, setDrawnReplacement] = useState(null);

  const availableLockoutColors = COLORS.filter((c) => !(game.lockedOutColors || []).includes(c));
  const noValidTargets = def?.needsEligible && eligible.length === 0;
  const noValidSwapPair = def?.needsTwoStates && eligible.length < 2;
  const noValidColors = def?.needsColor && availableLockoutColors.length === 0;

  const primaryState = def?.needsTwoStates || def?.needsEligible ? game.states[stateIdx] : (def?.needsState ? game.states[stateIdx] : null);
  const swapPartner = def?.needsTwoStates ? game.states[otherStateIdx] : null;
  const cost = !me ? 0
    : def?.needsTwoStates ? Math.max(debateActionCost(game, me, primaryState), debateActionCost(game, me, swapPartner))
    : debateActionCost(game, me, primaryState);

  const draw = () => setDrawnReplacement(clone(shuffle(DECK)[0]));

  const finalizeRedraw = (swapIn) => mutate((g) => {
    const p = g.players.find((pl) => pl.id === myId);
    const ord = debateOrder(g);
    if (ord[g.debateTurnIdx]?.id !== myId || g.debateResolved) return g;
    const st = g.states[stateIdx];
    const actCost = debateActionCost(g, p, st);
    if (swapIn) {
      if (p.tokens < actCost) return g;
      p.tokens -= actCost;
      st.issues = drawnReplacement.issues.map((it) => ({ ...it }));
      st.color = drawnReplacement.color;
      pushLog(g, `${p.name} redraws ${st.region} — swaps in a fresh ${drawnReplacement.color} card (cost ${actCost} token${actCost === 1 ? "" : "s"}).`);
    } else {
      pushLog(g, `${p.name} redraws ${st.region}, sees it, and keeps the original — free.`);
    }
    g.debateTurnIdx += 1;
    if (g.debateTurnIdx >= ord.length) g.debateResolved = true;
    return g;
  });

  const act = () => mutate((g) => {
    const p = g.players.find((pl) => pl.id === myId);
    const d = DEBATE_MAP[g.debateActionId];
    const ord = debateOrder(g);
    if (ord[g.debateTurnIdx]?.id !== myId || g.debateResolved) return g;

    if (d.id === "swapstates") {
      const a = g.states[stateIdx];
      const b = g.states[otherStateIdx];
      if (!a || !b || a.id === b.id) return g;
      const actCost = Math.max(debateActionCost(g, p, a), debateActionCost(g, p, b));
      if (p.tokens < actCost) return g;
      p.tokens -= actCost;
      ["issues", "weights", "tier", "color", "removedIssueIdx"].forEach((f) => { const tmp = a[f]; a[f] = b[f]; b[f] = tmp; });
      pushLog(g, `${p.name} swaps ${a.region} \u2194 ${b.region} entirely (cost ${actCost} token${actCost === 1 ? "" : "s"}).`);
      g.debateResolved = true; // Exclusive — claimed, nobody else gets a turn this round
      return g;
    }
    if (d.id === "votegrab") {
      p.personalVotes += 3;
      if (p.coalition) g.coalitions[p.coalition].total = (g.coalitions[p.coalition].total || 0) + 3;
      pushLog(g, `${p.name} uses Vote Grab \u2014 +3v, free.`);
      g.debateResolved = true;
      return g;
    }
    if (d.id === "lockout") {
      if (!color) return g;
      const st = g.states[stateIdx];
      const actCost = debateActionCost(g, p, st);
      if (p.tokens < actCost) return g;
      p.tokens -= actCost;
      st.silenced[color] = true;
      g.lockedOutColors = [...(g.lockedOutColors || []), color];
      pushLog(g, `${p.name} locks ${color} out of ${st.region} (cost ${actCost} token${actCost === 1 ? "" : "s"}) \u2014 ${color} can never be locked out again this game.`);
      g.debateResolved = true;
      return g;
    }
    if (d.id === "rally") {
      const st = g.states[stateIdx];
      const actCost = debateActionCost(g, p, st);
      if (p.tokens < actCost) return g;
      p.tokens -= actCost;
      st.rallyColor = p.coalition || null;
      pushLog(g, `${p.name} rallies the base at ${st.region} (cost ${actCost} token${actCost === 1 ? "" : "s"}).`);
    }
    if (d.id === "tokengrab") {
      p.tokens += 1;
      pushLog(g, `${p.name} uses Token Grab \u2014 +1 token, free.`);
    }
    if (d.id === "rally" || d.id === "tokengrab") {
      g.debateTurnIdx += 1;
      if (g.debateTurnIdx >= ord.length) g.debateResolved = true;
    }
    return g;
  });

  const pass = () => mutate((g) => {
    const p = g.players.find((pl) => pl.id === myId);
    const ord = debateOrder(g);
    if (ord[g.debateTurnIdx]?.id !== myId || g.debateResolved) return g;
    pushLog(g, `${p?.name} passes on Debate.`);
    g.debateTurnIdx += 1;
    if (g.debateTurnIdx >= ord.length) g.debateResolved = true;
    return g;
  });

  if (game.event?.type === "noDebate") {
    return (
      <div className="card-panel">
        <h3>Debate Phase</h3>
        <div style={{ background: "#f6d9d5", border: "3px solid #a6362c", borderRadius: 6, padding: 14, textAlign: "center" }}>
          <p style={{ fontSize: 18, fontWeight: 700, color: "#a6362c", margin: 0 }}>🤐 Gag Order</p>
          <p style={{ fontSize: 13, margin: "4px 0 0" }}>No Debate actions may be used this round — skip straight to Card Play using the button below.</p>
        </div>
      </div>
    );
  }
  if (!def || !me) return null;

  return (
    <div className="card-panel">
      <MyStatusBar game={game} myId={myId} />
      <h3>Debate Phase</h3>
      {ballotCard && (
        <>
          <p style={{ fontSize: 12, opacity: 0.75, marginBottom: 4 }}>This round's shared Ballot card — a State is only a legal target if it has at least one matching issue:</p>
          <div className="hand-card" style={{ "--card-color": `var(--${ballotCard.color})`, marginBottom: 10 }}>
            <div className="card-window">
              <span className="pip tl">{ballotCard.color[0]}</span>
              <span className="pip br">{ballotCard.color[0]}</span>
              <div className="card-watermark">{ballotCard.color[0]}</div>
              <div className="card-title">{ballotCard.color}</div>
              <div className="card-rule" />
              {ballotCard.issues.map((it, i) => <div key={i} className="issue-row" style={zoneBlockStyle(it.stance)}><ZoneTag stance={it.stance} /> {ISSUES[it.issue]} <span className="mono" style={{ opacity: 0.7 }}>· {it.stance}</span></div>)}
            </div>
          </div>
          <p style={{ fontSize: 11, opacity: 0.7, marginTop: -6, marginBottom: 10 }}>Eligible States right now: {eligible.length > 0 ? eligible.map((s) => s.region).join(", ") : "none"}.</p>
        </>
      )}
      <div style={{ background: "#f4ecd8", border: "2px solid var(--ink)", borderRadius: 4, padding: "8px 10px", marginBottom: 10 }}>
        <b>This round's Debate action: {def.name}</b>
        <span className="badge" style={{ marginLeft: 8, background: def.category === "exclusive" ? "var(--gold)" : "#fff", border: "1.5px solid var(--ink)" }}>
          {def.category === "exclusive" ? "One player only — lowest votes go first" : "Everyone gets a turn — highest votes go first"}
        </span>
        <p style={{ fontSize: 12, margin: "4px 0 0" }}>{def.desc}</p>
      </div>

      {game.debateResolved ? (
        <p style={{ opacity: 0.75 }}>Debate is done for this round.</p>
      ) : !isMyTurn ? (
        <p>Waiting on <b>{turnPlayer?.name}</b>…</p>
      ) : (
        <div>
          <p style={{ fontSize: 13 }}>It's your turn.</p>
          {(noValidTargets || noValidSwapPair) && <p style={{ fontSize: 12, color: "#a6362c" }}>Not enough eligible States for this action right now — nothing to do but pass.</p>}
          {noValidColors && <p style={{ fontSize: 12, color: "#a6362c" }}>Every color has already been Locked Out once this game — nothing left to target.</p>}

          {def.id === "swapstates" && !noValidSwapPair && (
            <div className="row" style={{ marginBottom: 8 }}>
              <label>Swap: <select className="input" style={{ width: 200 }} value={stateIdx} onChange={(e) => setStateIdx(Number(e.target.value))}>
                {eligible.map((s) => <option key={s.id} value={game.states.indexOf(s)}>{s.region}</option>)}
              </select></label>
              <label>with: <select className="input" style={{ width: 200 }} value={otherStateIdx} onChange={(e) => setOtherStateIdx(Number(e.target.value))}>
                {eligible.filter((s) => game.states.indexOf(s) !== stateIdx).map((s) => <option key={s.id} value={game.states.indexOf(s)}>{s.region}</option>)}
              </select></label>
            </div>
          )}

          {def.id === "redraw" && !noValidTargets && (
            <div style={{ marginBottom: 8 }}>
              <label>State: <select className="input" style={{ width: 200 }} value={stateIdx} onChange={(e) => { setStateIdx(Number(e.target.value)); setDrawnReplacement(null); }}>
                {eligible.map((s) => <option key={s.id} value={game.states.indexOf(s)}>{s.region}</option>)}
              </select></label>
              {!drawnReplacement ? (
                <div style={{ marginTop: 8 }}><button className="btn sm outline" onClick={draw}>Draw a Replacement Card (free to look)</button></div>
              ) : (
                <div style={{ marginTop: 8 }}>
                  <p style={{ fontSize: 12, opacity: 0.75 }}>Current card vs. the draw — swap in costs {cost} token{cost === 1 ? "" : "s"}, keeping the original is free.</p>
                  <div className="row" style={{ alignItems: "flex-start" }}>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: 11, fontWeight: 700, margin: "0 0 4px" }}>Current</p>
                      <StateIssueList state={game.states[stateIdx]} carryover={game.carryover?.[game.states[stateIdx].region]} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: 11, fontWeight: 700, margin: "0 0 4px" }}>Drawn</p>
                      <div className="hand-card" style={{ "--card-color": `var(--${drawnReplacement.color})` }}>
                        <div className="card-window">
                          <span className="pip tl">{drawnReplacement.color[0]}</span>
                          <span className="pip br">{drawnReplacement.color[0]}</span>
                          <div className="card-watermark">{drawnReplacement.color[0]}</div>
                          <div className="card-title">{drawnReplacement.color}</div>
                          <div className="card-rule" />
                          {drawnReplacement.issues.map((it, i) => <div key={i} className="issue-row" style={zoneBlockStyle(it.stance)}><ZoneTag stance={it.stance} /> {ISSUES[it.issue]} <span className="mono" style={{ opacity: 0.7 }}>· {it.stance}</span></div>)}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="row" style={{ marginTop: 8 }}>
                    <button className="btn sm" disabled={me.tokens < cost} onClick={() => finalizeRedraw(true)}>Swap It In ({cost} token{cost === 1 ? "" : "s"})</button>
                    <button className="btn sm outline" onClick={() => finalizeRedraw(false)}>Keep Original (free)</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {(def.id === "rally" || def.id === "lockout") && (
            <div className="row" style={{ marginBottom: 8 }}>
              <label>State: <select className="input" style={{ width: 200 }} value={stateIdx} onChange={(e) => setStateIdx(Number(e.target.value))}>
                {game.states.map((s, i) => <option key={s.id} value={i}>{s.region}</option>)}
              </select></label>
              {def.id === "lockout" && !noValidColors && (
                <select className="input" value={color} onChange={(e) => setColor(e.target.value)} style={{ width: 160 }}>
                  <option value="">— pick a color —</option>
                  {availableLockoutColors.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
            </div>
          )}

          {def.id !== "redraw" && (
            <div className="row">
              <button className="btn lg" disabled={noValidTargets || noValidSwapPair || noValidColors || me.tokens < cost || (def.id === "lockout" && !color)} onClick={act}>Use It ({cost} token{cost === 1 ? "" : "s"})</button>
              <button className="btn lg outline" onClick={pass}>Pass</button>
            </div>
          )}
          {def.id === "redraw" && !drawnReplacement && (
            <div className="row">
              <button className="btn lg outline" onClick={pass}>Pass</button>
            </div>
          )}
        </div>
      )}
      <div className="divider" />
      <h4 style={{ margin: "4px 0" }}>Your Hand</h4>
      <p style={{ fontSize: 11, opacity: 0.7, marginTop: -2, marginBottom: 6 }}>Worth checking before Debate wraps — see if any of these are worth saving for Card Play instead.</p>
      <HandGrid ids={me.hand} />
    </div>
  );
}

function MyStatusBar({ game, myId }) {
  const me = game.players.find((p) => p.id === myId);
  if (!me) return null;
  const level = (game.nudgeCount?.[me.id] || 0) + 1;
  return (
    <div className="row" style={{ background: "#f4ecd8", border: "2px solid var(--ink)", borderRadius: 4, padding: "6px 10px", fontSize: 12, marginBottom: 10, gap: 14 }}>
      <span>🪙 <b>{me.tokens}</b> tokens</span>
      <span>Nudge Level: <b style={{ color: level > 1 ? "#a6362c" : "inherit" }}>{level}</b> {level > 1 ? `(caught on a roll of ${Math.min(level, 5)} or below — a 6 is always safe; carries over until you're caught and withdraw)` : "(a clean slate)"}</span>
      {isMinorityEligible(game, me.coalition) && <span className="badge" style={{ background: "var(--gold)", color: "var(--ink)" }}>★ minority</span>}
    </div>
  );
}

function Timer({ startedAt, durationSec = 300, onTick }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const remaining = startedAt ? Math.max(0, durationSec - Math.floor((now - startedAt) / 1000)) : null;
  useEffect(() => { if (onTick) onTick(remaining); }, [remaining, onTick]);
  if (!startedAt) return null;
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  return (
    <div className="badge mono" style={{ background: remaining <= 30 ? "var(--RED)" : "var(--navy)", color: "#fff", fontSize: 14 }}>
      {remaining > 0 ? `⏱ ${mm}:${ss}` : "⏱ Time's up!"}
    </div>
  );
}

function CardPreview({ card, state, carry }) {
  const weights = state.weights || WEIGHTS;
  const matches = state.issues.map((it, idx) => {
    const entry = card.issues.find((ic) => ic.issue === it.issue);
    if (!entry || state.removedIssueIdx === idx) return null;
    const mode = zoneOf(it.stance);
    const w = weights[idx] + (carry?.[idx] || 0);
    let strong;
    if (mode === "anti") strong = entry.stance <= 3;
    else if (mode === "pro") strong = entry.stance >= 7;
    else strong = Math.abs(entry.stance - 5) <= 1;
    return { idx, issue: it.issue, mode, stance: entry.stance, w, strong };
  }).filter(Boolean);
  if (!matches.length) return <p style={{ fontSize: 11, opacity: 0.7 }}>This card shares no issues with that State — you can still play it, but it can't score there.</p>;
  return (
    <div style={{ fontSize: 11, marginTop: 4 }}>
      {matches.map((m) => (
        <div key={m.idx} style={{ color: m.strong ? "var(--navy)" : "#7a6f5c" }}>
          Issue {m.idx + 1} ({ISSUES[m.issue]}): your stance {m.stance} is {m.strong ? "well-positioned" : "a stretch"} for {zoneLabel[m.mode]} — up to {m.w}v if you win it.
        </div>
      ))}
    </div>
  );
}

function issueMatches(issueId, states) {
  return states
    .filter((s) => s.issues.some((si) => si.issue === issueId))
    .map((s) => {
      const idx = s.issues.findIndex((x) => x.issue === issueId);
      return { region: s.region, mode: zoneOf(s.issues[idx].stance), stateId: s.id, issueIdx: idx };
    });
}

function CardPlayPanel({ game, myId, mutate }) {
  const me = game.players.find((p) => p.id === myId);
  const [assign, setAssign] = useState(() => Object.fromEntries(me.hand.map((id) => [id, ""])));
  const [focusStateId, setFocusStateId] = useState(null);
  const [focusIssueIdx, setFocusIssueIdx] = useState(null); // narrows the focus to one specific issue on focusStateId, instead of all 3
  const [focusCardId, setFocusCardId] = useState(null); // flips the perspective: one hand card, matched against all 5 States at once
  const [mulliganPicks, setMulliganPicks] = useState([]);
  const submitted = !!game.submitted?.[myId];
  const usedStates = new Set(Object.values(assign).filter(Boolean));
  const playedCount = me.hand.filter((id) => assign[id]).length;
  const focusedState = focusStateId ? game.states.find((s) => s.id === focusStateId) : null;
  const focusedCard = focusCardId ? DECK_MAP[focusCardId] : null;

  // Only one focus is ever active — State, single Issue, or Card. Setting
  // any one of the three clears the other two.
  const focusState = (stateId) => { setFocusStateId((prev) => (prev === stateId && focusIssueIdx === null ? null : stateId)); setFocusIssueIdx(null); setFocusCardId(null); };
  const focusIssue = (stateId, idx) => {
    setFocusCardId(null);
    if (focusStateId === stateId && focusIssueIdx === idx) { setFocusStateId(null); setFocusIssueIdx(null); return; }
    setFocusStateId(stateId);
    setFocusIssueIdx(idx);
  };
  const focusCard = (cardId) => {
    setFocusStateId(null); setFocusIssueIdx(null);
    setFocusCardId((prev) => (prev === cardId ? null : cardId));
  };
  const clearFocus = () => { setFocusStateId(null); setFocusIssueIdx(null); setFocusCardId(null); };
  const usedMulligan = !!game.mulligansUsed?.[myId];

  // Lets the Garden Map (rendered by StandingsPanel, a totally separate
  // part of the tree in several different screens) tell this panel to
  // focus a specific State and scroll to it — via a plain DOM event
  // instead of threading shared state through every place these two
  // components happen to both appear.
  useEffect(() => {
    const handler = (e) => { setFocusStateId(e.detail); setFocusIssueIdx(null); setFocusCardId(null); };
    window.addEventListener("onion-focus-state", handler);
    return () => window.removeEventListener("onion-focus-state", handler);
  }, []);

  const toggleMulliganPick = (cid) => {
    setMulliganPicks((prev) => {
      if (prev.includes(cid)) return prev.filter((x) => x !== cid);
      if (prev.length >= 2) return prev;
      return [...prev, cid];
    });
  };

  const confirmMulligan = () => {
    if (mulliganPicks.length !== 2 || usedMulligan) return;
    const [discarded1, discarded2] = mulliganPicks;
    const drawn = shuffle(DECK)[0];
    mutate((g) => {
      const p = g.players.find((pl) => pl.id === myId);
      if (!p || g.mulligansUsed?.[myId]) return g;
      if (!p.hand.includes(discarded1) || !p.hand.includes(discarded2)) return g;
      p.hand = [...p.hand.filter((cid) => cid !== discarded1 && cid !== discarded2), drawn.id];
      g.mulligansUsed = { ...(g.mulligansUsed || {}), [myId]: true };
      pushLog(g, `${p.name} discards 2 cards to draw 1 new one — net down a card this round, refills at the top of next Round.`);
      return g;
    });
    setAssign((prev) => {
      const next = { ...prev };
      delete next[discarded1];
      delete next[discarded2];
      next[drawn.id] = "";
      return next;
    });
    setMulliganPicks([]);
  };

  const submit = () => mutate((g) => {
    const p = g.players.find((pl) => pl.id === myId);
    me.hand.forEach((cid) => {
      const sid = assign[cid];
      if (!sid) return;
      const gs = g.states.find((x) => x.id === sid);
      gs.plays[myId] = { cardId: cid, adjustments: {} };
      p.played = [...new Set([...(p.played || []), DECK_MAP[cid].color])];
    });
    // Unplayed cards carry over into next round's hand (see startRound).
    p.hand = p.hand.filter((cid) => !assign[cid]);
    g.submitted = { ...(g.submitted || {}), [myId]: true };
    pushLog(g, `${p.name} has locked in their plays (${playedCount} card${playedCount === 1 ? "" : "s"}).`);
    return g;
  });

  const submittedCount = Object.values(game.submitted || {}).filter(Boolean).length;
  const [remaining, setRemaining] = useState(null);
  const warnedRef = useRef(false);
  const handleTick = useCallback((r) => {
    setRemaining(r);
    if (r !== null && r <= 30 && r > 0 && !warnedRef.current) {
      warnedRef.current = true;
      playHurryUpSound();
    }
    if (r !== null && r > 30) warnedRef.current = false; // reset if the clock ever restarts (new round)
  }, []);

  return (
    <div className="card-panel">
      <MyStatusBar game={game} myId={myId} />
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h3 style={{ margin: 0 }}>Card Play</h3>
        <Timer startedAt={game.cardPlayStartedAt} onTick={handleTick} />
      </div>
      {remaining !== null && remaining <= 30 && remaining > 0 && !submitted && (
        <div style={{ background: "var(--RED)", color: "#fff", border: "3px solid var(--ink)", borderRadius: 6, padding: "8px 12px", marginBottom: 8, textAlign: "center", fontWeight: 700, fontSize: 15 }}>
          ⏰ Choose quickly! Only {remaining}s left this round.
        </div>
      )}
      <p style={{ fontSize: 13 }}>{submittedCount} / 5 candidates have submitted.</p>
      {submitted ? (
        <p>You're locked in. Waiting on the others…</p>
      ) : (
        <>
          <div style={{ textAlign: "center", marginBottom: 10 }}>
            <button className="btn lg gold" onClick={submit}>✓ Lock In My Plays</button>
          </div>
          <p style={{ fontSize: 13, opacity: 0.85 }}>Five States are open this round. Placing a card is optional — anything you don't play carries into next round's hand (up to a max of 8 cards).</p>
          <ZoneLegend />
          <p style={{ fontSize: 12, opacity: 0.75 }}>Click <b>Focus whole State</b>, or click any single issue on a State, to see — right on your hand cards — which issues fit well there and which don't. Only one focus is active at a time, and it clears the moment you assign a card.</p>
          <div className="cardplay-columns">
            <div className="cardplay-states">
              {game.states.map((s) => {
                const isFocused = focusStateId === s.id && focusIssueIdx === null;
                return (
                  <div key={s.id} id={`state-${s.id}`} style={focusStateId === s.id ? {
                    outline: "3px solid var(--gold)", outlineOffset: 2, borderRadius: 10,
                    position: "sticky", top: 0, zIndex: 5, background: "var(--paper)", paddingBottom: 4,
                  } : undefined}>
                    <RegionSpace game={game} region={s.region}>
                      <div style={{ textAlign: "right", marginBottom: 4 }}>
                        <button className={`btn sm ${isFocused ? "gold" : "outline"}`} onClick={() => focusState(s.id)}>
                          {isFocused ? "✓ Focused (whole State)" : "Focus whole State"}
                        </button>
                      </div>
                      <p style={{ fontSize: 10, opacity: 0.65, marginTop: -2, marginBottom: 4 }}>Or click a single issue below to focus just that one, or focus one of your own cards to see it matched against every State at once.</p>
                      {focusedCard && (() => {
                        const cardMatches = focusedCard.issues
                          .map((ci, ii) => {
                            const pos = s.issues.findIndex((si) => si.issue === ci.issue);
                            if (pos < 0) return null;
                            return { cardIssueIdx: ii, statePos: pos, fit: fitQuality(ci.stance, zoneOf(s.issues[pos].stance)) };
                          })
                          .filter(Boolean);
                        return (
                          <div style={{ background: cardMatches.length ? "#fff3cf" : "#eee", border: `2px solid ${cardMatches.length ? "var(--gold)" : "var(--ink)"}`, borderRadius: 4, padding: "6px 9px", marginBottom: 8 }}>
                            <b style={{ fontSize: 12 }}>🎯 {cardMatches.length} of 3 issues from your focused {focusedCard.color} card match here</b>
                            {cardMatches.map((m) => (
                              <div key={m.cardIssueIdx} style={{ fontSize: 11, marginTop: 3 }}>
                                <span style={{ color: m.fit.color, fontWeight: 700 }}>{m.fit.icon} {m.fit.label}</span> — {ISSUES[focusedCard.issues[m.cardIssueIdx].issue]}
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                      <StateIssueList state={s} carryover={game.carryover?.[s.region]} myColor={me.coalition} event={game.event} onPick={(idx) => focusIssue(s.id, idx)} editableIdx={focusStateId === s.id ? focusIssueIdx : null} assignedCard={(() => { const cid = Object.keys(assign).find((k) => assign[k] === s.id); return cid ? DECK_MAP[cid] : null; })()} />
                    </RegionSpace>
                  </div>
                );
              })}
            </div>
            <div className="cardplay-hand">
              <h4 style={{ margin: "4px 0" }}>Your Cards ({playedCount} of {me.hand.length} placed)</h4>
              <div style={{ background: usedMulligan ? "#eee" : "#f4ecd8", border: "2px solid var(--ink)", borderRadius: 4, padding: "6px 9px", marginBottom: 8 }}>
                {usedMulligan ? (
                  <p style={{ fontSize: 12, margin: 0, opacity: 0.7 }}>✓ Mulligan already used this Round — refills at the top of next Round.</p>
                ) : (
                  <>
                    <p style={{ fontSize: 12, margin: "0 0 4px" }}><b>🔄 Mulligan (once per Round):</b> pick 2 cards below to discard, draw 1 new one back — a net loss of 1 card now, refilled by the normal top-up next Round.</p>
                    <div className="row" style={{ gap: 5, flexWrap: "wrap", marginBottom: 4 }}>
                      {me.hand.map((cid) => {
                        const c = DECK_MAP[cid];
                        const picked = mulliganPicks.includes(cid);
                        return (
                          <button key={cid} className="btn sm" style={{ background: picked ? "var(--gold)" : "#fff", border: `1.5px solid var(--${c.color})`, color: "var(--ink)", padding: "2px 7px", fontSize: 11 }} onClick={() => toggleMulliganPick(cid)}>
                            {picked ? "✓ " : ""}{c.color[0]}: {ISSUES[c.issues[0].issue].split(" ").slice(0, 2).join(" ")}
                          </button>
                        );
                      })}
                    </div>
                    <button className="btn sm gold" disabled={mulliganPicks.length !== 2} onClick={confirmMulligan}>Discard {mulliganPicks.length}/2, Draw 1</button>
                  </>
                )}
              </div>
              {focusedState ? (
                <>
                <p style={{ fontSize: 11, opacity: 0.7, marginTop: -2, marginBottom: 4 }}>Focused on <b>{focusedState.region}</b>{focusIssueIdx !== null ? <> — just <b>{ISSUES[focusedState.issues[focusIssueIdx].issue]}</b></> : null} — crossed-out issues don't {focusIssueIdx !== null ? "match this specific issue" : "appear there at all"}. Playable issues are rated <span style={{ color: "#2f7d4f", fontWeight: 700 }}>★ Good Fit</span>, <span style={{ color: "#8f6a1f", fontWeight: 700 }}>⚡ Worth a Shot</span>, or <span style={{ color: "#a6362c", fontWeight: 700 }}>✗ Terrible Fit</span>, each showing exactly how many votes that issue is worth here right now. <button className="btn sm outline" style={{ marginLeft: 4, padding: "1px 6px", fontSize: 10 }} onClick={clearFocus}>Clear</button></p>
                <div style={{ fontSize: 11, opacity: 0.75, background: "#f4ecd8", border: "1.5px solid var(--ink)", borderRadius: 4, padding: "6px 8px", marginBottom: 8 }}>
                  <b>If two candidates play the exact same number here, the tie breaks in order:</b>
                  <div style={{ marginTop: 3 }}><b>Tiebreaker 1 — Candidate Color</b> — each candidate's own coalition color vs. this State's wheel (shown up on the State card).</div>
                  <div><b>Tiebreaker 2 — Issue Color</b> — only checked if Tiebreaker 1 is <i>also</i> tied, which only happens between two <b>teammates</b> on the same coalition. That's what each card's badge below shows.</div>
                </div>
                </>
              ) : (
                <p style={{ fontSize: 11, opacity: 0.7, marginTop: -2, marginBottom: 6 }}>Issues that already appear on an open State show a fit rating — <span style={{ color: "#2f7d4f", fontWeight: 700 }}>★ Good</span>, <span style={{ color: "#8f6a1f", fontWeight: 700 }}>⚡ Worth a Shot</span>, or <span style={{ color: "#a6362c", fontWeight: 700 }}>✗ Terrible</span> — for each State it matches. Focus a State on the left for a cleaner, one-State-at-a-time view.</p>
              )}
              {me.hand.map((id) => {
                const c = DECK_MAP[id];
                const targetState = game.states.find((s) => s.id === assign[id]);
                const isCardFocused = focusCardId === id;
                const isAssigned = !!targetState;
                return (
                  <React.Fragment key={id}>
                  <div className="hand-card wide" style={{ "--card-color": `var(--${c.color})`, marginBottom: 8, outline: isAssigned ? "4px solid #2f7d4f" : isCardFocused ? "3px solid var(--gold)" : "none", outlineOffset: 2 }}>
                    {isAssigned && (
                      <div style={{
                        position: "absolute", top: -12, left: -12, width: 34, height: 34, borderRadius: "50%",
                        background: "#2f7d4f", border: "2.5px solid var(--ink)", color: "#fff", fontSize: 20, fontWeight: 700,
                        display: "flex", alignItems: "center", justifyContent: "center", zIndex: 6,
                      }} title={`Assigned to ${targetState.region}`}>✓</div>
                    )}
                    <div className="card-window" style={isAssigned ? { background: "linear-gradient(#fdf8ec, #fdf8ec), linear-gradient(rgba(47,125,79,0.14), rgba(47,125,79,0.14))", backgroundBlendMode: "normal" } : undefined}>
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <div>
                          <div className="row" style={{ gap: 6 }}>
                            <div className="card-title" style={{ textAlign: "left" }}>{c.color}</div>
                            <button className={`btn sm ${isCardFocused ? "gold" : "outline"}`} style={{ padding: "1px 8px", fontSize: 10 }} onClick={() => focusCard(id)}>
                              {isCardFocused ? "✓ Focused" : "🎯 Focus This Card"}
                            </button>
                            {isAssigned && <span className="badge" style={{ background: "#2f7d4f", color: "#fff" }}>✓ Playing at {targetState.region}</span>}
                          </div>
                          {focusedState && (() => {
                            const { rank, beats, losesTo, hierarchy: h } = wheelTiebreakInfo(c.color, focusedState);
                            const badgeColor = rank === 0 ? "#2f7d4f" : rank === h.length - 1 ? "#a6362c" : "#8f6a1f";
                            return (
                              <div style={{ fontSize: 11, background: "#fff", border: `1.5px solid ${badgeColor}`, borderRadius: 4, padding: "4px 7px", marginBottom: 6 }}>
                                <div style={{ fontWeight: 700, color: badgeColor }}>{rank === 0 ? "🎯" : rank === h.length - 1 ? "🚫" : "•"} Tiebreaker 2 — Issue Color</div>
                                <div>This issue beats: {colorList(beats)}. Loses to: {colorList(losesTo)}.</div>
                              </div>
                            );
                          })()}
                          {c.issues.map((it, i) => {
                            const matches = issueMatches(it.issue, game.states);
                            const hit = matches.length > 0;
                            // If a single issue is focused (not the whole State), only
                            // that exact issue position counts as a match — narrower
                            // than "any of this State's 3 issues."
                            const rawIssuePos = focusedState ? focusedState.issues.findIndex((fi) => fi.issue === it.issue) : -1;
                            const focusedIssuePos = focusedState && (focusIssueIdx === null || rawIssuePos === focusIssueIdx) ? rawIssuePos : -1;
                            const focusedIssueMatch = focusedIssuePos >= 0 ? focusedState.issues[focusedIssuePos] : null;
                            const playableHere = !focusedState || !!focusedIssueMatch;
                            const focusedFit = focusedIssueMatch ? fitQuality(it.stance, zoneOf(focusedIssueMatch.stance)) : null;
                            const focusedWeight = focusedIssuePos >= 0 ? (focusedState.weights?.[focusedIssuePos] ?? WEIGHTS[focusedIssuePos]) : null;
                            const focusedCarry = focusedIssuePos >= 0 ? (game.carryover?.[focusedState.region]?.[focusedIssuePos] || 0) : 0;
                            return (
                              <div key={i} className="issue-row" style={zoneBlockStyle(it.stance, {
                                outline: focusedFit ? `2px solid ${focusedFit.color}` : "none",
                                display: "flex", alignItems: "center", gap: 8,
                                opacity: focusedState && !playableHere ? 0.4 : 1,
                              })}>
                                <span className="mono" style={{ fontSize: 20, fontWeight: 700, color: zoneColor[zoneOf(it.stance)], lineHeight: 1, minWidth: 22, textAlign: "center", textDecoration: focusedState && !playableHere ? "line-through" : "none" }}>{it.stance}</span>
                                <span style={{ textDecoration: focusedState && !playableHere ? "line-through" : "none" }}>
                                  <ZoneTag stance={it.stance} /> {ISSUES[it.issue]}
                                  {!focusedState && hit && (
                                    <span style={{ marginLeft: 6, fontSize: 11, opacity: 0.85 }}>
                                      {matches.map((m, mi) => {
                                        const f = fitQuality(it.stance, m.mode);
                                        return (
                                          <span key={mi}>
                                            {mi > 0 && ", "}
                                            <span style={{ color: f.color, fontWeight: 700 }}>{f.icon} {f.label}</span> at{" "}
                                            <button className="btn sm outline" style={{ padding: "0 5px", fontSize: 10 }} onClick={() => focusIssue(m.stateId, m.issueIdx)}>{m.region} 🎯</button>
                                          </span>
                                        );
                                      })}
                                    </span>
                                  )}
                                  {focusedFit && (
                                    <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, color: focusedFit.color }}>
                                      {focusedFit.icon} {focusedFit.label} · <span className="mono">worth {focusedWeight}{focusedCarry > 0 ? ` +${focusedCarry}` : ""}v</span>
                                    </span>
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        <select className="input" style={{ width: 190 }} value={assign[id]} onChange={(e) => { setAssign({ ...assign, [id]: e.target.value }); if (e.target.value) clearFocus(); }}>
                          <option value="">— hold this card —</option>
                        {game.states.filter((s) => !s.silenced?.[c.color] && (!usedStates.has(s.id) || assign[id] === s.id)).map((s) => (
                          <option key={s.id} value={s.id}>{s.region}</option>
                        ))}
                        </select>
                      </div>
                    </div>
                  </div>
                  {targetState && <CardPreview card={c} state={targetState} carry={game.carryover?.[targetState.region]} />}
                  </React.Fragment>
                );
              })}
              <button className="btn lg gold" onClick={submit}>✓ Lock In My Plays</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function TiebreakNote({ tb }) {
  if (!tb) return null;
  if (tb.type === "hierarchy") {
    return (
      <div style={{ fontSize: 11, color: "var(--navy)", marginTop: 2 }}>
        ⚖ Tiebreaker (issue, step 2 — Coalition Color): {tb.tiedColors.map((c, i) => <React.Fragment key={c}>{i > 0 && " vs "}<ColorBadge color={c} /></React.Fragment>)} were tied — decided by this State's tie order, <ColorBadge color={tb.resolvedBy} /> wins.
      </div>
    );
  }
  if (tb.type === "cardColor") {
    return (
      <div style={{ fontSize: 11, color: "var(--navy)", marginTop: 2 }}>
        ⚖ Tiebreaker (issue, step 3 — Card Color): still tied after Coalition Color — decided by the card colors played, {tb.tiedColors.map((c, i) => <React.Fragment key={c}>{i > 0 && " vs "}<ColorBadge color={c} /></React.Fragment>)}, <ColorBadge color={tb.resolvedBy} /> wins.
      </div>
    );
  }
  if (tb.type === "soloFallback") {
    return (
      <div style={{ fontSize: 11, color: "var(--gold2)", marginTop: 2 }}>
        ⚖ Independent Rule (issue, step 4 — last resort): still tied even after Coalition Color and Card Color — a solo candidate was in that final knot, so they get the nod outright.
      </div>
    );
  }
  if (tb.type === "unbreakable") {
    return (
      <div style={{ fontSize: 11, color: "#a6362c", marginTop: 2 }}>
        ⚖ Unbreakable tie (issue): tied even after Number, Coalition Color, and Card Color — nobody scores this issue.
      </div>
    );
  }
  return null;
}

function StateTiebreakNote({ tb, game }) {
  if (!tb) return null;
  const renderGroup = (gk) => {
    const members = game.coalitions?.[gk]?.members || [];
    const names = members.map((pid) => game.players.find((p) => p.id === pid)?.name).filter(Boolean).join("+");
    return (
      <React.Fragment key={gk}>
        <ColorBadge color={gk} />{names && ` (${names})`}
      </React.Fragment>
    );
  };
  if (tb.type === "coalitionColor") {
    return (
      <div style={{ fontSize: 12, color: "var(--navy)", marginTop: 4 }}>
        ⚖ Tiebreaker (State, step 2 — Coalition Color): {tb.tiedGroups.map((gk, i) => <React.Fragment key={gk}>{i > 0 && " vs "}{renderGroup(gk)}</React.Fragment>)} tied on combined votes — decided by tie order, {renderGroup(tb.resolvedBy)} wins.
      </div>
    );
  }
  if (tb.type === "cardColor") {
    return (
      <div style={{ fontSize: 12, color: "var(--navy)", marginTop: 4 }}>
        ⚖ Tiebreaker (State, step 3 — Card Color): {tb.tiedGroups.map((gk, i) => <React.Fragment key={gk}>{i > 0 && " vs "}{renderGroup(gk)}</React.Fragment>)} still tied after Coalition Color — decided by the best card color each played, {renderGroup(tb.resolvedBy)} wins.
      </div>
    );
  }
  if (tb.type === "soloFallbackState") {
    return (
      <div style={{ fontSize: 12, color: "var(--gold2)", marginTop: 4 }}>
        ⚖ Independent Rule (State, step 4 — last resort): {tb.tiedGroups.map((gk, i) => <React.Fragment key={gk}>{i > 0 && " vs "}{renderGroup(gk)}</React.Fragment>)} still tied after Coalition Color and Card Color — a solo faction was among them, so {renderGroup(tb.resolvedBy)} takes it outright.
      </div>
    );
  }
  if (tb.type === "unresolved") {
    return (
      <div style={{ fontSize: 12, color: "#a6362c", marginTop: 4 }}>
        ⚖ Unresolved tie (State): {tb.tiedGroups.map((gk, i) => <React.Fragment key={gk}>{i > 0 && " vs "}{renderGroup(gk)}</React.Fragment>)} couldn't be separated even after all three tiebreak steps — deadlock, regional credit rolls forward.
      </div>
    );
  }
  return null;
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

function ResultsPanel({ game, myId, isHost, mutate, localMode }) {
  const resolutions = resolveRound(game);
  const ranking = [...game.players].sort((a, b) => b.personalVotes - a.personalVotes);
  const turnIdx = game.tokenTurnIdx || 0;
  const turnPlayer = ranking[turnIdx];
  const [issueIdx, setIssueIdx] = useState(0);
  const [dir, setDir] = useState(1);
  const [stateSel, setStateSel] = useState(game.states[0]?.id);
  const [lastRoll, setLastRoll] = useState(null);

  // Nudge Level IS the fraud catch-threshold — one shared number, not two.
  // Starts at 1 each Round, rises by 1 on every attempt (safe or caught).
  const nudgeLevel = (p) => (game.nudgeCount?.[p.id] || 0) + 1;

  // stateSel must always point to a State the CURRENT turn player actually
  // played in — otherwise the dropdown can visually show one State while
  // silently still targeting a stale one from a previous player's turn,
  // and a "Nudge" click quietly no-ops (no play found there, nothing to
  // adjust, no error shown). Re-anchor it every time the turn changes.
  useEffect(() => {
    if (!turnPlayer) return;
    const validStates = game.states.filter((s) => s.plays[turnPlayer.id]);
    if (!validStates.some((s) => s.id === stateSel)) {
      setStateSel(validStates[0]?.id);
    }
    setLastRoll(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnPlayer && turnPlayer.id]);

  // CPU turn during the Nudge phase — a real decision now, not a blind
  // pass. Handles both "not caught yet, decide whether to nudge" and
  // "just got caught, decide double down vs. withdraw" — the latter case
  // didn't exist before, which meant a bot getting caught would have
  // softlocked the whole phase with nobody able to resolve it.
  useEffect(() => {
    if (!(turnPlayer && turnPlayer.isBot && turnIdx < ranking.length)) return;
    const t = setTimeout(() => mutate((g) => {
      const ord = [...g.players].sort((a, b) => b.personalVotes - a.personalVotes);
      const p = ord[g.tokenTurnIdx || 0];
      if (!p || p.id !== turnPlayer.id) return g; // stale timer from a prior render
      const style = botPersonality(p.name).nudge;

      if (g.pendingCatch) {
        const pc = g.pendingCatch;
        if (pc.playerId !== p.id) return g;
        const newLevel = pc.level + 1;
        if (style === "aggressive" && p.tokens >= newLevel) {
          g.nudgeCount = { ...(g.nudgeCount || {}), [p.id]: pc.level };
          g.pendingCatch = null;
          const st = g.states.find((s) => s.id === pc.stateId);
          attemptNudge(g, p, st, pc.issueIdx, pc.dir);
          if (!g.pendingCatch) g.tokenTurnIdx = (g.tokenTurnIdx || 0) + 1;
        } else {
          const st = g.states.find((s) => s.id === pc.stateId);
          const preCatch = resolveState(g, st);
          const lostVotes = preCatch.totals[p.id] || 0;
          delete st.plays[p.id];
          st.fraudIncidents = [...(st.fraudIncidents || []), { playerName: p.name, roll: null, meterAtCatch: pc.level, lostVotes }];
          g.nudgeCount = { ...(g.nudgeCount || {}), [p.id]: 0 };
          pushLog(g, `🚨 ${p.name} (CPU) withdraws from ${st.region} after getting caught — forfeits ${lostVotes}v, Nudge Level resets to 1.`);
          g.pendingCatch = null;
          g.tokenTurnIdx = (g.tokenTurnIdx || 0) + 1;
        }
        return g;
      }

      if (style !== "never") {
        const opportunities = findNudgeOpportunities(g, p.id);
        const stateIds = Object.keys(opportunities);
        const willTry = stateIds.length > 0 && (style === "aggressive" || Math.random() < 0.5);
        if (willTry) {
          const targetStateId = stateIds[Math.floor(Math.random() * stateIds.length)];
          const st = g.states.find((s) => s.id === targetStateId);
          const opp = opportunities[targetStateId][0];
          const level = (g.nudgeCount?.[p.id] || 0) + 1;
          if (p.tokens >= level) {
            attemptNudge(g, p, st, opp.issueIdx, opp.dir);
            if (!g.pendingCatch) g.tokenTurnIdx = (g.tokenTurnIdx || 0) + 1;
            return g;
          }
        }
      }
      g.tokenTurnIdx = (g.tokenTurnIdx || 0) + 1;
      return g;
    }), 650);
    return () => clearTimeout(t);
  }, [turnIdx, turnPlayer && turnPlayer.id, game.pendingCatch, mutate]);

  const attemptNudge = (g, p, st, targetIssueIdx, targetDir) => {
    const level = (g.nudgeCount?.[p.id] || 0) + 1;
    if (p.tokens < level) return false;
    if (!st) { pushLog(g, `${p.name} tried to nudge but had no State selected — nothing happened.`); return false; }
    const play = st.plays[p.id];
    if (!play) { pushLog(g, `${p.name} tried to nudge ${st.region} but has no play there — nothing happened.`); return false; }

    const before = resolveState(g, st);
    const beforeIssue = before.issueResults[targetIssueIdx];
    const beforeStance = beforeIssue.contributions.find((c) => c.playerId === p.id)?.stance;

    p.tokens -= level;
    const roll = 1 + Math.floor(Math.random() * 6);
    // Catch-check is capped at 5 — a roll of 6 is always safe, no matter
    // how high Level has climbed over the course of a persistent nudging
    // streak. Cost still scales with the real (uncapped) level, so it
    // keeps getting more expensive even once risk plateaus.
    const caught = roll <= Math.min(level, 5);
    if (caught) {
      g.pendingCatch = { playerId: p.id, stateId: st.id, level, issueIdx: targetIssueIdx, dir: targetDir };
      setLastRoll({ roll, level, caught: true, region: st.region });
      pushLog(g, `⚠ ${p.name} rolled a ${roll} against Nudge Level ${level} at ${st.region} — CAUGHT. Double down or withdraw?`);
    } else {
      play.adjustments[targetIssueIdx] = (play.adjustments[targetIssueIdx] || 0) + targetDir;
      g.nudgeCount = { ...(g.nudgeCount || {}), [p.id]: level };
      const after = resolveState(g, st);
      const afterIssue = after.issueResults[targetIssueIdx];
      const afterStance = afterIssue.contributions.find((c) => c.playerId === p.id)?.stance;
      const winnerName = (id) => (id ? g.players.find((pl) => pl.id === id)?.name : null);
      setLastRoll({
        roll, level, caught: false, region: st.region,
        issueName: ISSUES[st.issues[targetIssueIdx].issue], oldStance: beforeStance, newStance: afterStance,
        issueWinnerBefore: winnerName(beforeIssue.winnerId), issueWinnerAfter: winnerName(afterIssue.winnerId),
        stateWinnerBefore: winnerName(before.overallWinnerId), stateWinnerAfter: winnerName(after.overallWinnerId),
      });
      pushLog(g, `${p.name} spends ${level} token${level === 1 ? "" : "s"} nudging ${st.region} — rolled a ${roll}, safe. Nudge Level rises to ${level + 1}.`);
    }
    return true;
  };

  const spend = () => mutate((g) => {
    // Re-verify turn order against the FRESH state, not the outer
    // render's possibly-stale turnPlayer — Debate already did this
    // correctly; the Nudge phase was missing the same guard.
    const freshRanking = [...g.players].sort((a, b) => b.personalVotes - a.personalVotes);
    const freshTurnPlayer = freshRanking[g.tokenTurnIdx || 0];
    if (!freshTurnPlayer || freshTurnPlayer.id !== turnPlayer.id || g.pendingCatch) return g;
    const p = g.players.find((pl) => pl.id === turnPlayer.id);
    const st = g.states.find((s) => s.id === stateSel);
    attemptNudge(g, p, st, issueIdx, dir);
    return g;
  });

  const doubleDown = () => mutate((g) => {
    const freshRanking = [...g.players].sort((a, b) => b.personalVotes - a.personalVotes);
    const freshTurnPlayer = freshRanking[g.tokenTurnIdx || 0];
    if (!freshTurnPlayer || freshTurnPlayer.id !== turnPlayer.id) return g;
    const pc = g.pendingCatch;
    if (!pc || pc.playerId !== turnPlayer.id) return g;
    const p = g.players.find((pl) => pl.id === pc.playerId);
    const st = g.states.find((s) => s.id === pc.stateId);
    g.nudgeCount = { ...(g.nudgeCount || {}), [p.id]: pc.level }; // Level rises even though caught
    g.pendingCatch = null;
    attemptNudge(g, p, st, issueIdx, dir);
    return g;
  });

  const withdraw = () => mutate((g) => {
    const freshRanking = [...g.players].sort((a, b) => b.personalVotes - a.personalVotes);
    const freshTurnPlayer = freshRanking[g.tokenTurnIdx || 0];
    if (!freshTurnPlayer || freshTurnPlayer.id !== turnPlayer.id) return g;
    const pc = g.pendingCatch;
    if (!pc || pc.playerId !== turnPlayer.id) return g;
    const p = g.players.find((pl) => pl.id === pc.playerId);
    const st = g.states.find((s) => s.id === pc.stateId);
    const preCatch = resolveState(g, st);
    const lostVotes = preCatch.totals[p.id] || 0;
    delete st.plays[p.id];
    st.fraudIncidents = [...(st.fraudIncidents || []), { playerName: p.name, roll: null, meterAtCatch: pc.level, lostVotes }];
    // Getting caught and walking away is what resets Nudge Level now —
    // not the Round boundary. Back to 1 for whenever nudging starts again.
    g.nudgeCount = { ...(g.nudgeCount || {}), [p.id]: 0 };
    pushLog(g, `🚨 ${p.name} withdraws from ${st.region} after getting caught — forfeits ${lostVotes}v, Nudge Level resets to 1, done nudging this Round.`);
    setLastRoll({ withdrawn: true, region: st.region, lostVotes });
    g.pendingCatch = null;
    // Deliberately NOT advancing tokenTurnIdx here — that would flip
    // turnPlayer immediately and wipe this summary via the turn-change
    // reset effect before the player ever saw it. Advance only once they
    // click Continue on the summary panel below instead.
    return g;
  });

  const continueAfterWithdraw = () => mutate((g) => {
    g.tokenTurnIdx = (g.tokenTurnIdx || 0) + 1;
    return g;
  });

  const passTurn = () => mutate((g) => {
    g.tokenTurnIdx = (g.tokenTurnIdx || 0) + 1;
    return g;
  });

  const allDone = turnIdx >= ranking.length;
  const isMyLiveTurn = !allDone && turnPlayer && !turnPlayer.isBot && (localMode || myId === turnPlayer.id) && !game.pendingCatch;
  const nudgeOpportunities = isMyLiveTurn ? findNudgeOpportunities(game, turnPlayer.id) : {};

  const finalize = () => mutate((g) => {
    commitRound(g);
    g.tokenTurnIdx = 0;
    g.submitted = {};
    if (!g.noMerge && g.round === 1 && !g.consolidation1Done) {
      g.phase = "consolidation";
      pushLog(g, "Round 1 complete — Consolidation checkpoint opens.");
    } else if (g.round >= 5) {
      finalizeGame(g);
    } else {
      startRound(g);
    }
    return g;
  });

  const me = game.players.find((p) => p.id === myId);
  const myLevel = turnPlayer ? nudgeLevel(turnPlayer) : 1; // single source of truth — the button charges turnPlayer, so the displayed cost must read from the same place

  return (
    <div className="card-panel">
      <h3>Results — Round {game.round}</h3>
      {!allDone && turnPlayer && !turnPlayer.isBot && (localMode || myId === turnPlayer.id) && !game.pendingCatch && (
        <div style={{ textAlign: "center", marginBottom: 10 }}>
          <button className="btn lg outline" onClick={passTurn}>Pass (done for the round)</button>
          <p style={{ fontSize: 11, opacity: 0.65, marginTop: 4 }}>Or scroll down to the Token Nudge Phase section to actually nudge a State.</p>
        </div>
      )}
      {allDone && isHost && (
        <div style={{ textAlign: "center", marginBottom: 10 }}>
          <button className="btn lg gold" onClick={finalize}>✓ Finalize Round &amp; Continue</button>
        </div>
      )}
      <ZoneLegend />
      {game.states.map((s) => {
        const res = resolutions.find((r) => r.stateId === s.id);
        const orderedIssues = s.issues
          .map((it, idx) => ({ it, idx, ir: res.issueResults[idx] }))
          .sort((a, b) => (b.ir.weight || 0) - (a.ir.weight || 0));
        const winnerPlayer = res.overallWinnerId ? game.players.find((p) => p.id === res.overallWinnerId) : null;
        return (
          <div key={s.id}>
            <RegionSpace game={game} region={s.region}>
            {nudgeOpportunities[s.id] && (
              <div style={{ background: "#fff3cf", border: "2px solid var(--gold)", borderRadius: 4, padding: "6px 9px", marginBottom: 8 }}>
                <b>💡 Nudgeable —</b> a ±1 here could flip an issue you're currently losing into a win:
                <div className="row" style={{ marginTop: 4, gap: 6 }}>
                  {nudgeOpportunities[s.id].map((o, i) => (
                    <button key={i} className="btn sm gold" onClick={() => { setStateSel(s.id); setIssueIdx(o.issueIdx); setDir(o.dir); }}>
                      {ISSUES[s.issues[o.issueIdx].issue]} ({o.dir > 0 ? "+1" : "-1"})
                    </button>
                  ))}
                </div>
              </div>
            )}
            <StateIssueList state={s} carryover={game.carryover?.[s.region]} event={game.event} />
            {(s.fraudIncidents || []).length > 0 && (
              <div style={{ background: "#f6d9d5", border: "2px solid #a6362c", borderRadius: 4, padding: 8, margin: "6px 0" }}>
                {s.fraudIncidents.map((fi, i) => (
                  <div key={i} style={{ fontSize: 12, color: "#a6362c", fontWeight: 700 }}>
                    🚨 FRAUD CAUGHT: {fi.playerName} was caught at Nudge Level {fi.meterAtCatch} and withdrew from {s.region}, forfeiting {fi.lostVotes}v they would have won here.
                  </div>
                ))}
              </div>
            )}
            </RegionSpace>
            <div style={{ fontSize: 12 }}>
              {orderedIssues.map(({ it, idx, ir }) => {
                if (ir.skipped) return <div key={idx} style={{ marginBottom: 8 }}>Issue {idx + 1}: struck from record.</div>;
                const parts = [`${ir.printedWeight}v base`];
                if (ir.eventBonus) parts.push(`+${ir.eventBonus}v event`);
                if (ir.carry) parts.push(`+${ir.carry}v carryover`);
                return (
                  <div key={idx} style={{ marginBottom: 8 }}>
                    <div><b>{ISSUES[it.issue]}</b> (<span style={{ color: zoneColor[ir.mode], fontWeight: 700 }}>{zoneIcon[ir.mode]} {zoneLabel[ir.mode]}</span>) — <span className="mono" style={{ fontSize: 15, fontWeight: 700 }}>{ir.weight > 0 ? `+${ir.weight}v` : "0v"}</span></div>
                    <div style={{ fontSize: 10, opacity: 0.7 }}>{parts.join(" ")}{ir.winnerId ? ` = ${ir.printedWeight + ir.eventBonus + ir.carry}v` : ""}</div>
                    {ir.contributions.length === 0 && <div style={{ opacity: 0.7 }}>No one played this issue here.</div>}
                    {ir.contributions.map((c) => {
                      const isWinner = c.playerId === ir.winnerId;
                      return (
                        <div key={c.playerId} style={{ paddingLeft: 10 }}>
                          {isWinner ? "🏆 " : "· "}
                          <b>{c.playerName}</b> <ColorBadge color={c.tieColor} /> played stance {c.stance}
                          {c.cardColor !== c.tieColor && <span style={{ opacity: 0.6, fontSize: 10 }}> (card: {c.cardColor})</span>}
                        </div>
                      );
                    })}
                    {ir.minorityBonus > 0 && <div style={{ fontSize: 11, color: "var(--gold2)", paddingLeft: 10 }}>★ +{ir.minorityBonus}v minority catch-up bonus, awarded after the win</div>}
                    {ir.rallyBonus > 0 && <div style={{ fontSize: 11, color: "var(--gold2)", paddingLeft: 10 }}>+{ir.rallyBonus}v Rally the Base bonus</div>}
                    <TiebreakNote tb={ir.tiebreak} />
                  </div>
                );
              })}
              <div className="divider" />
              {winnerPlayer ? (
                <div>
                  <b>State winner: {winnerPlayer.name}</b> <ColorBadge color={winnerPlayer.coalition} /> (+1 token, regional credit for {s.region})
                </div>
              ) : <div>State unclaimed (deadlock) — its regional credit rolls into next round's State here.</div>}
              <StateTiebreakNote tb={res.stateTiebreak} game={game} />
              {res.memberTiebreak && (
                <div style={{ fontSize: 12, color: "var(--navy)", marginTop: 4 }}>
                  ⚖ Tiebreaker (candidate, step 3 — Card Color{res.memberTiebreak.type === "personalVotes" ? " → personal votes" : ""}): {res.memberTiebreak.tied.map((pid, i) => (
                    <React.Fragment key={pid}>{i > 0 && " vs "}<b>{game.players.find((p) => p.id === pid)?.name}</b></React.Fragment>
                  ))} tied within the winning coalition — {res.memberTiebreak.type === "personalVotes" ? "still tied by card color, so decided by cumulative personal votes" : "decided by the card color each played"}, <b>{game.players.find((p) => p.id === res.memberTiebreak.resolvedBy)?.name}</b> leads the ticket.
                </div>
              )}
            </div>
          </div>
        );
      })}
      <div className="divider" />
      <h3>Token Nudge Phase</h3>
      <p style={{ fontSize: 13 }}>Now that everything's revealed, pay your current Nudge Level to try shifting your own played stances — then roll a die. Safe: your Level rises by 1. Caught: double down (Level rises, roll again, same State) or withdraw (forfeit that whole State, Nudge Level resets to 1, done nudging this Round). Nudge Level carries across Rounds — it only resets when you're caught and withdraw. A roll of 6 is always safe. Order (highest votes first): {ranking.map((p) => p.name).join(" → ")}</p>
      {!allDone ? (
        <div>
          <p><b>{turnPlayer.name}'s</b> turn ({turnPlayer.tokens} tokens, current Nudge Level {nudgeLevel(turnPlayer)} — caught on a roll of {Math.min(nudgeLevel(turnPlayer), 5)} or below).{turnPlayer.isBot && " (CPU thinking…)"}</p>
          {!turnPlayer.isBot && (localMode || myId === turnPlayer.id) ? (
            <div>
              {game.pendingCatch && game.pendingCatch.playerId === turnPlayer.id ? (
                <div style={{ background: "#f6d9d5", border: "3px solid #a6362c", borderRadius: 6, padding: 12 }}>
                  <p style={{ fontSize: 20, fontWeight: 700, color: "#a6362c", margin: 0 }}>🚨 CAUGHT!</p>
                  <p style={{ fontSize: 13, margin: "4px 0 10px" }}>Nudging <b>{ISSUES[game.states.find((s) => s.id === game.pendingCatch.stateId)?.issues[game.pendingCatch.issueIdx]?.issue]}</b> at <b>{game.states.find((s) => s.id === game.pendingCatch.stateId)?.region}</b>. What now?</p>
                  <div className="row">
                    <button className="btn lg" disabled={turnPlayer.tokens < game.pendingCatch.level + 1} onClick={doubleDown}>Double Down — pay {game.pendingCatch.level + 1}, roll again</button>
                    <button className="btn lg outline" onClick={withdraw}>Withdraw — forfeit this State, done for the Round</button>
                  </div>
                </div>
              ) : lastRoll?.withdrawn ? (
                <div style={{ background: "#f6d9d5", border: "3px solid #a6362c", borderRadius: 6, padding: 12 }}>
                  <p style={{ fontSize: 20, fontWeight: 700, color: "#a6362c", margin: 0 }}>🚨 WITHDRAWN</p>
                  <p style={{ fontSize: 13, margin: "4px 0 10px" }}>You pulled out of <b>{lastRoll.region}</b> after getting caught — forfeiting <b>{lastRoll.lostVotes}v</b> you would have won there. Done nudging this Round.</p>
                  <button className="btn lg gold" onClick={continueAfterWithdraw}>Continue</button>
                </div>
              ) : (
                <div>
                  <div className="row">
                    <select className="input" style={{ width: 180 }} value={stateSel} onChange={(e) => setStateSel(e.target.value)}>
                      {game.states.filter((s) => s.plays[turnPlayer.id]).map((s) => <option key={s.id} value={s.id}>{s.region}</option>)}
                    </select>
                    <select className="input" style={{ width: 260 }} value={issueIdx} onChange={(e) => setIssueIdx(Number(e.target.value))}>
                      {(() => {
                        const st = game.states.find((s) => s.id === stateSel);
                        if (!st) return null;
                        return st.issues.map((it, idx) => (
                          <option key={idx} value={idx}>{ISSUES[it.issue]} (stance {it.stance})</option>
                        ));
                      })()}
                    </select>
                    <select className="input" style={{ width: 90 }} value={dir} onChange={(e) => setDir(Number(e.target.value))}>
                      <option value={1}>+1</option><option value={-1}>-1</option>
                    </select>
                    <button className="btn lg" disabled={turnPlayer.tokens < myLevel} onClick={spend}>Nudge — pay {myLevel}, roll for fraud</button>
                    <button className="btn lg outline" onClick={passTurn}>Pass (done for the round)</button>
                  </div>
                  {lastRoll && !lastRoll.caught && (
                    <div style={{ background: "#e2f0e5", border: "3px solid #2f7d4f", borderRadius: 6, padding: 12, marginTop: 8 }}>
                      <p style={{ fontSize: 18, fontWeight: 700, color: "#2f7d4f", margin: 0 }}>✓ SAFE! (rolled {lastRoll.roll} vs. Level {lastRoll.level})</p>
                      <p style={{ fontSize: 14, margin: "6px 0" }}><b>{lastRoll.issueName}</b> at {lastRoll.region}: <span className="mono" style={{ fontSize: 17, fontWeight: 700 }}>{lastRoll.oldStance}</span> → <span className="mono" style={{ fontSize: 17, fontWeight: 700, color: "#2f7d4f" }}>{lastRoll.newStance}</span></p>
                      {lastRoll.issueWinnerBefore !== lastRoll.issueWinnerAfter ? (
                        <p style={{ fontSize: 14, fontWeight: 700, color: "#2f7d4f", margin: "0 0 4px" }}>🎉 Flips the issue winner: {lastRoll.issueWinnerBefore || "nobody"} → {lastRoll.issueWinnerAfter || "nobody"}!</p>
                      ) : (
                        <p style={{ fontSize: 12, opacity: 0.7, margin: "0 0 4px" }}>No change in who's currently winning this issue.</p>
                      )}
                      {lastRoll.stateWinnerBefore !== lastRoll.stateWinnerAfter && (
                        <p style={{ fontSize: 15, fontWeight: 700, color: "var(--ink)", background: "var(--gold)", display: "inline-block", padding: "3px 8px", borderRadius: 4, margin: 0 }}>🏆 This flips who's currently winning {lastRoll.region} entirely: {lastRoll.stateWinnerBefore || "nobody"} → {lastRoll.stateWinnerAfter || "nobody"}!</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : !turnPlayer.isBot ? <p style={{ opacity: 0.7 }}>Waiting on {turnPlayer.name}…</p> : null}
        </div>
      ) : (
        isHost ? <button className="btn lg gold" onClick={finalize}>✓ Finalize Round &amp; Continue</button> : <p>Waiting for the Chair to finalize…</p>
      )}
      {me && <MyRecap game={game} myId={myId} />}
    </div>
  );
}

function MyRecap({ game, myId }) {
  const plays = game.states
    .map((s) => ({ s, play: s.plays[myId] }))
    .filter((x) => x.play);
  if (!plays.length) return null;
  return (
    <div className="card-panel" style={{ background: "#f4ecd8", marginTop: 10 }}>
      <h4 style={{ margin: "0 0 6px" }}>Your Round Recap</h4>
      {plays.map(({ s, play }) => {
        const card = DECK_MAP[play.cardId];
        return (
          <div key={s.id} style={{ fontSize: 12, marginBottom: 4 }}>
            <b>{s.region}:</b> played a {card.color} card ({card.issues.map((it) => `${ISSUES[it.issue]} · ${it.stance}`).join(", ")})
          </div>
        );
      })}
    </div>
  );
}

function StatesOverview({ game, myId }) {
  const me = myId ? game.players.find((p) => p.id === myId) : null;
  return (
    <div className="card-panel">
      <h3 style={{ marginTop: 0 }}>This Round's Five States</h3>
      <ZoneLegend />
      <div className="row" style={{ alignItems: "flex-start" }}>
        {game.states.map((s) => (
          <div key={s.id} style={{ flex: "1 1 260px", minWidth: 260 }}>
            <RegionSpace game={game} region={s.region}>
              <StateIssueList state={s} carryover={game.carryover?.[s.region]} myColor={me?.coalition} event={game.event} />
            </RegionSpace>
          </div>
        ))}
      </div>
    </div>
  );
}

function RoundView({ game, myId, isHost, mutate }) {
  const advanceToCardplay = () => mutate((g) => { g.stage = "cardplay"; g.cardPlayStartedAt = Date.now(); return g; });
  const submittedCount = Object.values(game.submitted || {}).filter(Boolean).length;
  return (
    <div className="wrap">
      <EventBanner game={game} />
      <StandingsPanel game={game} />
      {game.stage === "debate" && (
        <>
          {isHost && game.debateResolved && (
            <div style={{ textAlign: "center", marginBottom: 10 }}>
              <button className="btn lg gold" onClick={advanceToCardplay}>Move to Card Play →</button>
            </div>
          )}
          <StatesOverview game={game} myId={myId} />
          <DebatePanel game={game} myId={myId} mutate={mutate} />
          {isHost && game.debateResolved && <div style={{ textAlign: "right" }}><button className="btn lg gold" onClick={advanceToCardplay}>Move to Card Play →</button></div>}
          {isHost && !game.debateResolved && <p style={{ opacity: 0.7, textAlign: "right" }}>Waiting for this round's Debate turn order to finish…</p>}
          {!isHost && <p style={{ opacity: 0.7 }}>Waiting for the Chair to open Card Play…</p>}
        </>
      )}
      {game.stage === "cardplay" && submittedCount < 5 && <CardPlayPanel game={game} myId={myId} mutate={mutate} />}
      {game.stage === "cardplay" && submittedCount >= 5 && <ResultsPanel game={game} myId={myId} isHost={isHost} mutate={mutate} />}
    </div>
  );
}

function RegionControlBar({ game, region, width }) {
  const breakdown = regionBreakdown(game);
  const entries = Object.entries(breakdown[region] || {}).sort((a, b) => b[1].count - a[1].count);
  const total = entries.reduce((sum, e) => sum + e[1].count, 0);
  // 5 individual territory tiles, one per Round — filled in with whoever
  // won that Round's State here, not a proportional bar. Reads like an
  // actual map being colored in over the game, not a bar chart.
  const colorByRound = {};
  game.regionHistory.filter((h) => h.region === region).forEach((h) => { colorByRound[h.round] = h.color; });
  const tileW = Math.max(16, Math.floor(((width || 128) - 16) / 5));
  return (
    <div style={{ width: width || 128 }}>
      <div style={{ display: "flex", gap: 3 }}>
        {[1, 2, 3, 4, 5].map((r) => {
          const color = colorByRound[r];
          const reached = r <= game.round;
          const discount = color && isMinorityEligible(game, color) ? MINORITY_REGION_DISCOUNT : 0;
          const bonus = color ? bonusForCount(breakdown[region]?.[color]?.count || 0, discount) : 0;
          return (
            <div
              key={r}
              title={color ? `Round ${r}: won by ${color}` : reached ? `Round ${r}: unclaimed (deadlock)` : `Round ${r}: not played yet`}
              style={{
                width: tileW, height: 30, borderRadius: 4, border: "2px solid var(--ink)",
                background: color ? `var(--${color})` : reached ? "repeating-linear-gradient(45deg, #d8cdb0, #d8cdb0 3px, #cabf9f 3px, #cabf9f 6px)" : "#f2ead4",
                opacity: reached ? 1 : 0.45,
                display: "flex", alignItems: "center", justifyContent: "center", color: "#fff",
                fontFamily: "'Anton',sans-serif", fontSize: 11,
                outline: bonus > 0 ? "2px solid var(--gold)" : "none", outlineOffset: -2,
              }}
            >
              {color ? color[0] : ""}
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 10, marginTop: 3, textAlign: "center" }}>{total > 0 ? `${total}/5 States claimed` : "No States claimed here yet"}</div>
      <div style={{ fontSize: 9, textAlign: "center", opacity: 0.75 }}>
        {entries.map(([key, v]) => {
          const discount = isMinorityEligible(game, key) ? MINORITY_REGION_DISCOUNT : 0;
          const bonus = bonusForCount(v.count, discount);
          if (bonus <= 0) return null;
          return <span key={key}>{key} +{bonus}v{discount > 0 ? "★" : ""} </span>;
        })}
      </div>
    </div>
  );
}

function RegionMap({ game }) {
  return (
    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
      {REGIONS.map((r) => (
        <div key={r}>
          <RegionControlBar game={game} region={r} />
          <div style={{ fontSize: 10, marginTop: -6, textAlign: "center", opacity: 0.7 }}>{r}</div>
        </div>
      ))}
    </div>
  );
}

// 5 raised garden beds (one per Region), each subdivided into 5 small
// planting cells (one per Round) that color in as States get claimed —
// a real illustrated layout instead of a bar chart, fitting the
// vegetable-candidate theme. Laid out 3-over-2 so no beds overlap.
const GARDEN_BEDS = [
  { x: 8, y: 64, w: 136, h: 96 },
  { x: 152, y: 64, w: 136, h: 96 },
  { x: 296, y: 64, w: 136, h: 96 },
  { x: 8, y: 178, w: 208, h: 96 },
  { x: 224, y: 178, w: 208, h: 96 },
];
function Sprout({ cx, cy }) {
  return (
    <g transform={`translate(${cx},${cy})`}>
      <line x1={0} y1={4} x2={0} y2={-2.5} stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
      <ellipse cx={-2.6} cy={-2.5} rx={2.8} ry={1.6} fill="#fff" transform="rotate(-35 -2.6 -2.5)" opacity={0.92} />
      <ellipse cx={2.6} cy={-2.5} rx={2.8} ry={1.6} fill="#fff" transform="rotate(35 2.6 -2.5)" opacity={0.92} />
    </g>
  );
}
function GardenMap({ game }) {
  const breakdown = regionBreakdown(game);
  return (
    <svg viewBox="0 0 440 290" style={{ width: "100%", maxWidth: 480, display: "block", margin: "0 auto" }}>
      <defs>
        <pattern id="tilled" width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={7} height={7} fill="#cabf9f" />
          <line x1={0} y1={0} x2={0} y2={7} stroke="#b3a582" strokeWidth={2} />
        </pattern>
        <pattern id="soilSpecks" width={14} height={14} patternUnits="userSpaceOnUse">
          <rect width={14} height={14} fill="#e8dcc0" />
          <circle cx={3} cy={4} r={0.8} fill="#c2b28c" /><circle cx={10} cy={2} r={0.6} fill="#c2b28c" />
          <circle cx={7} cy={9} r={0.9} fill="#c2b28c" /><circle cx={12} cy={11} r={0.6} fill="#c2b28c" />
        </pattern>
      </defs>

      {/* Sky + grass */}
      <rect x={0} y={0} width={440} height={290} rx={12} fill="#bcd9ee" />
      <circle cx={402} cy={26} r={14} fill="var(--gold)" stroke="#a97e1f" strokeWidth={1.5} />
      {[...Array(8)].map((_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <line key={i} x1={402 + Math.cos(a) * 17} y1={26 + Math.sin(a) * 17} x2={402 + Math.cos(a) * 22} y2={26 + Math.sin(a) * 22} stroke="var(--gold)" strokeWidth={2} strokeLinecap="round" />;
      })}
      <path d="M0,58 Q220,36 440,58 L440,290 L0,290 Z" fill="#a7c98a" />
      {/* Picket fence along the top of the grass line */}
      {[...Array(23)].map((_, i) => (
        <g key={i}>
          <rect x={4 + i * 19} y={38} width={9} height={18} fill="#f4ecd8" stroke="var(--ink)" strokeWidth={1} />
          <path d={`M${4 + i * 19},38 L${8.5 + i * 19},32 L${13 + i * 19},38 Z`} fill="#f4ecd8" stroke="var(--ink)" strokeWidth={1} />
        </g>
      ))}
      <text x={220} y={16} textAnchor="middle" fontFamily="Anton, sans-serif" fontSize={14} fill="var(--ink)" opacity={0.75}>🧅 THE ONION PATCH</text>

      {REGIONS.map((region, i) => {
        const bed = GARDEN_BEDS[i];
        const colorByRound = {};
        game.regionHistory.filter((h) => h.region === region).forEach((h) => { colorByRound[h.round] = h.color; });
        const cellSize = 20, gap = 5;
        const cellsW = cellSize * 5 + gap * 4;
        const startX = bed.x + (bed.w - cellsW) / 2;
        const cellY = bed.y + bed.h - cellSize - 12;
        const targetState = game.states.find((s) => s.region === region);
        const jumpToState = () => {
          if (!targetState) return;
          window.dispatchEvent(new CustomEvent("onion-focus-state", { detail: targetState.id }));
          setTimeout(() => document.getElementById(`state-${targetState.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
        };
        const bonusEntries = Object.entries(breakdown[region] || {}).map(([c, d]) => {
          const disc = isMinorityEligible(game, c) ? MINORITY_REGION_DISCOUNT : 0;
          return [c, bonusForCount(d.count, disc)];
        }).filter(([, b]) => b > 0);
        return (
          <g key={region} onClick={jumpToState} style={{ cursor: targetState ? "pointer" : "default" }}>
            <title>{targetState ? `Jump to ${region}` : region}</title>
            <rect x={bed.x} y={bed.y} width={bed.w} height={bed.h} rx={8} fill="#6b4d2a" stroke="var(--ink)" strokeWidth={3} />
            {/* Wood-grain plank lines on the frame */}
            <line x1={bed.x + 5} y1={bed.y + bed.h * 0.32} x2={bed.x + bed.w - 5} y2={bed.y + bed.h * 0.32} stroke="#523a1f" strokeWidth={1.2} opacity={0.6} />
            <line x1={bed.x + 5} y1={bed.y + bed.h * 0.68} x2={bed.x + bed.w - 5} y2={bed.y + bed.h * 0.68} stroke="#523a1f" strokeWidth={1.2} opacity={0.6} />
            <rect x={bed.x + 4} y={bed.y + 4} width={bed.w - 8} height={bed.h - 8} rx={5} fill="url(#soilSpecks)" />
            <text x={bed.x + bed.w / 2} y={bed.y + 17} textAnchor="middle" fontFamily="Anton, sans-serif" fontSize={9.5} fill="var(--ink)">{region.toUpperCase()}</text>
            {bonusEntries.length > 0 && (
              <g>
                <rect x={bed.x + bed.w / 2 - (bonusEntries.map(([c, b]) => `${c} +${b}v`).join("  ").length * 2.6 + 6)} y={bed.y + 23} width={bonusEntries.map(([c, b]) => `${c} +${b}v`).join("  ").length * 5.2 + 12} height={12} rx={6} fill="var(--gold)" stroke="var(--ink)" strokeWidth={1} />
                <text x={bed.x + bed.w / 2} y={bed.y + 32} textAnchor="middle" fontFamily="'JetBrains Mono', monospace" fontSize={8} fontWeight="bold" fill="var(--ink)">
                  🏆 {bonusEntries.map(([c, b]) => `${c} +${b}v`).join("  ")}
                </text>
              </g>
            )}
            {[1, 2, 3, 4, 5].map((r, ci) => {
              const color = colorByRound[r];
              const reached = r <= game.round;
              const discount = color && isMinorityEligible(game, color) ? MINORITY_REGION_DISCOUNT : 0;
              const bonus = color ? bonusForCount(breakdown[region]?.[color]?.count || 0, discount) : 0;
              const cx = startX + ci * (cellSize + gap);
              return (
                <g key={r}>
                  <rect
                    x={cx} y={cellY} width={cellSize} height={cellSize} rx={4}
                    fill={color ? `var(--${color})` : reached ? "url(#tilled)" : "#f2ead4"}
                    stroke={bonus > 0 ? "var(--gold)" : "var(--ink)"} strokeWidth={bonus > 0 ? 2.5 : 1.5}
                    opacity={reached ? 1 : 0.55}
                  >
                    <title>{color ? `Round ${r}: won by ${color}` : reached ? `Round ${r}: unclaimed (deadlock)` : `Round ${r}: not played yet`}</title>
                  </rect>
                  {color && <Sprout cx={cx + cellSize / 2} cy={cellY + cellSize / 2 + 2} />}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

function StandingsPanel({ game }) {
  const ranking = [...game.players].sort((a, b) => b.personalVotes - a.personalVotes);
  const breakdown = regionBreakdown(game);
  const coalitionKeys = Object.keys(game.coalitions || {}).filter((c) => (game.coalitions[c]?.members || []).length > 0);
  return (
    <div className="card-panel" style={{ background: "#f4ecd8" }}>
      <h3 style={{ marginTop: 0 }}>Standings</h3>
      <div className="row" style={{ alignItems: "flex-start", gap: 24 }}>
        <div style={{ flex: "1 1 220px" }}>
          <h4 style={{ margin: "4px 0" }}>Candidates</h4>
          {ranking.map((p, i) => (
            <div key={p.id} className="row" style={{ marginBottom: 4, gap: 6 }}>
              <span className="mono" style={{ width: 18 }}>{i + 1}.</span>
              <Pin color={p.coalition}>{(p.coalition || "?")[0]}</Pin>
              <b>{p.name}</b>
              <span className="mono">{p.personalVotes}v</span>
              <span className="mono" style={{ opacity: 0.7 }}>🪙{p.tokens}</span>
            </div>
          ))}
        </div>
        {coalitionKeys.length > 0 && (
          <div style={{ flex: "1 1 180px" }}>
            <h4 style={{ margin: "4px 0" }}>Coalitions</h4>
            {coalitionKeys.sort((a, b) => (game.coalitions[b].total || 0) - (game.coalitions[a].total || 0)).map((c) => (
              <div key={c} className="row" style={{ marginBottom: 4 }}>
                <ColorBadge color={c} /> <span className="mono">{game.coalitions[c].total || 0}v</span>
                <span style={{ fontSize: 11, opacity: 0.7 }}>({game.coalitions[c].members.length} member{game.coalitions[c].members.length === 1 ? "" : "s"})</span>
                {isMinorityEligible(game, c) && <span style={{ fontSize: 11, opacity: 0.75 }}>★ minority catch-up</span>}
              </div>
            ))}
          </div>
        )}
        <div style={{ flex: "2 1 320px" }}>
          <h4 style={{ margin: "4px 0" }}>Regional Control</h4>
          <GardenMap game={game} />
        </div>
      </div>
    </div>
  );
}

function ConsolidationScreen({ game, isHost, mutate }) {
  const label = "Consolidation Checkpoint (after Round 1)";
  const alreadyRun = game.consolidation1Done;
  const lc = game.lastConsolidation;

  const proceed = () => mutate((g) => {
    g.phase = "round";
    startRound(g);
    return g;
  });

  const runStandard = () => mutate((g) => {
    runConsolidation(g, label);
    g.consolidation1Done = true;
    return g;
  });

  return (
    <div className="wrap">
      <StandingsPanel game={game} />
      <div className="card-panel">
        <h2>Consolidation Checkpoint</h2>
        <p style={{ fontSize: 13 }}>Whoever's in last place after Round 1 rolls up into whoever's directly above them — never straight to the leader — forfeiting every State they've banked under their own color. Everyone not involved gets a consolation token. This is the only merge all game — Rounds 2 through 5 play out with whatever coalitions exist after this.</p>

        {!alreadyRun && (
          isHost ? <button className="btn gold" onClick={runStandard}>Run Consolidation</button> : <p>Waiting for the Chair to run Consolidation…</p>
        )}

        {alreadyRun && lc && (
          lc.skipped ? (
            <p style={{ fontSize: 13 }}>Only one faction remains — nothing left to consolidate.</p>
          ) : (
            <div className="card-panel" style={{ background: "#f4ecd8" }}>
              <p style={{ fontSize: 13, margin: 0 }}>
                {lc.peerMerge ? "Bottom two, tied with each other: " : ""}
                <ColorBadge color={lc.losingColor} /> ({lc.losingMemberNames}) rolls up into <ColorBadge color={lc.receivingColor} /> ({lc.receivingMemberNames}) — forfeits <b>{lc.forfeitedStates}</b> banked State win{lc.forfeitedStates === 1 ? "" : "s"}. Everyone else gains <b>1 token</b>.
              </p>
            </div>
          )
        )}

        <div className="divider" />
        {alreadyRun ? (
          isHost ? <button className="btn gold" onClick={proceed}>Continue to Round 2</button> : <p>Waiting for the Chair to continue…</p>
        ) : null}
      </div>
    </div>
  );
}

function RegionRewardTable({ game }) {
  const breakdown = regionBreakdown(game);
  return (
    <div className="card-panel">
      <h3 style={{ marginTop: 0 }}>Regional Control Bonuses</h3>
      <p style={{ fontSize: 12, opacity: 0.75 }}>3 States in a region = +4 votes · 4 States = +10 votes · 5 States = +20 votes.</p>
      <RegionMap game={game} />
      <div className="divider" />
      {REGIONS.map((r) => {
        const entries = Object.entries(breakdown[r] || {}).sort((a, b) => b[1].count - a[1].count);
        return (
          <div key={r} style={{ marginBottom: 6, fontSize: 13 }}>
            <b>{r}:</b>{" "}
            {entries.length === 0 ? <span style={{ opacity: 0.6 }}>unclaimed</span> : entries.map(([key, v], i) => {
              const discount = isMinorityEligible(game, key) ? MINORITY_REGION_DISCOUNT : 0;
              const bonus = bonusForCount(v.count, discount);
              return (
                <span key={key}>
                  {i > 0 && ", "}
                  <ColorBadge color={key} /> {v.count} state{v.count === 1 ? "" : "s"}{discount > 0 ? " ★" : ""}{bonus > 0 ? <b> (+{bonus}v)</b> : ""}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function EndScreen({ game }) {
  const r = game.results;
  if (!r) return null;
  return (
    <div className="wrap">
      <div className="card-panel">
        <h2>Election Called</h2>
        {r.soloWinner ? (
          <p><ColorBadge color={r.winnerColor} /> <b>{r.cabinet[0]?.name}</b> wins as an independent — never merged with anyone all game. 🏆</p>
        ) : (
          <p><span className="badge" style={{ background: `var(--${r.winnerColor})`, color: "#fff" }}>{PARTY_NAMES[r.winnerColor]}</span> forms the government.</p>
        )}
        <div className="divider" />
        <h3 style={{ fontSize: 16 }}>{game.noMerge ? "Final Standings" : "Coalition Standings"}</h3>
        {r.coalitionBoard.map(([c, data]) => (
          <div key={c} style={{ marginBottom: 8 }}>
            <div className="row">
              <span className="badge" style={{ background: `var(--${c})`, color: "#fff" }}>{c}</span>
              <span style={{ fontSize: 11, opacity: 0.7 }}>({data.members.length} member{data.members.length === 1 ? "" : "s"})</span>
              {isMinorityEligible(game, c) && <span className="badge" style={{ background: "var(--gold)", color: "var(--ink)" }}>minority catch-up</span>}
              <span className="mono">{data.total || 0}v personal + {data.finalTotal - (data.total || 0)}v region = {data.finalTotal}v</span>
            </div>
            {(game.regionBonusDetail?.[c] || []).length > 0 && (
              <div style={{ fontSize: 11, opacity: 0.75, paddingLeft: 4 }}>
                region bonus from: {game.regionBonusDetail[c].map((d) => `${d.region} (${d.count} states, +${d.bonus}v)`).join(", ")}
              </div>
            )}
          </div>
        ))}
        <div className="divider" />
        <h3 style={{ fontSize: 16 }}>Cabinet</h3>
        {r.cabinet.map((m) => (
          <div key={m.id} className="row" style={{ marginBottom: 6 }}>
            <Pin color={m.coalition}>★</Pin> <b>{m.role}:</b> {m.name} — {m.personalVotes} personal votes (includes +{m.leftoverTokens || 0}v from leftover tokens)
          </div>
        ))}
      </div>
      <RegionRewardTable game={game} />
    </div>
  );
}

/* ---------------- ROOT ---------------- */

export default function App() {
  const [mode, setMode] = useState(null); // null | 'online' | 'local-setup' | 'local'
  const [showSplash, setShowSplash] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [roomCode, setRoomCode] = useState(null);
  const [myId, setMyId] = useState(null);
  const [myName, setMyName] = useState(null);
  const [game, setGame] = useState(null);
  const savingRef = useRef(false);

  // local-mode-only UI state
  const [revealSeat, setRevealSeat] = useState(null);
  const [viewerId, setViewerId] = useState(null);

  const poll = useCallback(async () => {
    if (mode !== "online" || !roomCode || savingRef.current) return;
    const g = await loadGame(roomCode);
    if (g) setGame(g);
  }, [mode, roomCode]);

  useEffect(() => {
    if (mode !== "online" || !roomCode) return;
    poll();
    const t = setInterval(poll, 1800);
    return () => clearInterval(t);
  }, [mode, roomCode, poll]);

  // Sound cues — watches the shared game object for transitions and plays
  // a tone locally on whoever's device is watching, so every player hears
  // it, not just whoever triggered the action. Guarded against firing on
  // the very first load (joining a room or refreshing mid-game shouldn't
  // trigger a burst of catch-up sounds for state that was already true).
  const soundStateRef = useRef({ submittedCount: 0, debateResolved: false, round: 0, initialized: false });
  useEffect(() => {
    if (!game) return;
    const s = soundStateRef.current;
    const submittedCount = Object.keys(game.submitted || {}).length;
    const playerCount = game.players?.length || 5;
    const debateResolved = !!game.debateResolved;
    const round = game.round || 0;
    if (s.initialized) {
      if (submittedCount > s.submittedCount) {
        if (submittedCount >= playerCount) playStageCompleteSound();
        else playLockInSound();
      }
      if (debateResolved && s.debateResolved === false) playStageCompleteSound();
      if (round > s.round && s.round > 0) playStageCompleteSound();
    }
    s.submittedCount = submittedCount;
    s.debateResolved = debateResolved;
    s.round = round;
    s.initialized = true;
  }, [game]);

  const mutate = useCallback(async (fn) => {
    if (mode === "local") {
      setGame((prev) => {
        const next = clone(prev);
        return fn(next) || next;
      });
      return;
    }
    savingRef.current = true;
    // Two humans acting near-simultaneously used to lose one of their
    // updates outright: both would load the same stale snapshot, both
    // would save, and whichever save landed second would silently
    // overwrite the first with no trace of it.
    //
    // An earlier version of this fix verified success by comparing a
    // plain incrementing version number — but two DIFFERENT concurrent
    // writers starting from the same base both compute the SAME target
    // version (base+1), so that check could report false success for
    // both even when one had just silently overwritten the other. Using
    // a random per-attempt token instead of a number fixes that: two
    // independent writers essentially never generate the same token, so
    // the verify-read can actually tell whose write is the one that
    // landed, not just that some write with a matching number exists.
    let result = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      let base = await loadGame(roomCode);
      if (!base) base = game;
      const next = clone(base);
      result = fn(next) || next;
      const myToken = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      result.version = (base.version || 0) + 1;
      result._writeToken = myToken;
      await saveGame(roomCode, result);
      const check = await loadGame(roomCode);
      if (check?._writeToken === myToken) break; // our exact write is what's actually stored
      // else: a concurrent write landed in that gap — retry against the fresh state
    }
    setGame(result);
    savingRef.current = false;
  }, [mode, roomCode, game]);

  const enterRoom = (code, id, name) => {
    setMode("online");
    setRoomCode(code);
    setMyId(id);
    setMyName(name);
  };

  const startLocal = (players, noMerge, noDebate) => {
    const dealt = dealNewGame("LOCAL", players, noMerge, noDebate);
    startRound(dealt);
    setGame(dealt);
    setViewerId(players.find((p) => !p.isBot)?.id || players[0].id);
    setRevealSeat(null);
    setMode("local");
  };

  const leave = () => {
    setMode(null); setRoomCode(null); setMyId(null); setMyName(null); setGame(null);
    setRevealSeat(null); setViewerId(null);
  };

  // CPU autoplay — runs in local mode always, and in online mode only on the Chair's device
  const isOnlineHostForBots = mode === "online" && game && game.players[0]?.id === myId;
  useEffect(() => {
    if (!game) return;
    if (mode !== "local" && !isOnlineHostForBots) return;
    const t = setTimeout(() => {
      if (game.phase === "round" && game.stage === "cardplay") {
        const bots = game.players.filter((p) => p.isBot && !(game.submitted || {})[p.id]);
        if (bots.length) mutate((g) => { bots.forEach((b) => botPlayCards(g, b.id)); return g; });
      }
    }, 600);
    return () => clearTimeout(t);
  }, [
    mode,
    isOnlineHostForBots,
    game && game.phase,
    game && game.stage,
    game && JSON.stringify(game.submitted),
    mutate,
  ]);

  const active = mode === "online" ? !!roomCode : mode === "local" || mode === "sim" || mode === "local-setup";
  const isOnlineHost = mode === "online" && game && game.players[0]?.id === myId;

  return (
    <div className="soo">
      <style>{FONT_STYLE}</style>
      <div className="masthead">
        <h1>State of the Onion</h1>
        <div className="sub">A campaign of vegetables, votes, and vicious debate</div>
        <div style={{ position: "absolute", right: 14, top: 14 }} className="row">
          <button className="btn sm outline" style={{ color: "#fff", borderColor: "#fff" }} onClick={() => setShowHelp(true)}>How to Play</button>
          {active && <button className="btn sm outline" style={{ color: "#fff", borderColor: "#fff" }} onClick={leave}>Leave</button>}
        </div>
      </div>
      <HowToPlayModal open={showHelp} onClose={() => setShowHelp(false)} />

      {!mode && showSplash && <Splash onContinue={() => setShowSplash(false)} />}
      {!mode && !showSplash && <Landing onEnter={enterRoom} onLocal={() => setMode("local-setup")} onSim={() => setMode("sim")} />}
      {mode === "local-setup" && <LocalSetup onStart={startLocal} />}
      {mode === "sim" && <SimPanel />}

      {mode === "online" && !game && <div className="wrap"><div className="card-panel">Loading room {roomCode}…</div></div>}
      {mode === "online" && game && (
        <>
          {game.phase === "lobby" && <Lobby game={game} myId={myId} isHost={isOnlineHost} mutate={mutate} />}
          {game.phase === "round" && <RoundView game={game} myId={myId} isHost={isOnlineHost} mutate={mutate} />}
          {game.phase === "consolidation" && <ConsolidationScreen game={game} isHost={isOnlineHost} mutate={mutate} />}
          {game.phase === "end" && <EndScreen game={game} />}
        </>
      )}

      {mode === "local" && game && (
        <>
          {game.phase === "round" && game.stage === "debate" && (
            <div className="wrap">
              <EventBanner game={game} />
              <StandingsPanel game={game} />
              {game.debateResolved && (
                <div style={{ textAlign: "center", marginBottom: 10 }}>
                  <button className="btn lg gold" onClick={() => mutate((g) => { g.stage = "cardplay"; g.cardPlayStartedAt = Date.now(); return g; })}>Move to Card Play →</button>
                </div>
              )}
              <div className="card-panel">
                <label>Acting as: </label>
                <select className="input" style={{ width: 200, display: "inline-block" }} value={viewerId || ""} onChange={(e) => setViewerId(e.target.value)}>
                  {game.players.filter((p) => !p.isBot).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <p style={{ fontSize: 12, opacity: 0.7, marginTop: 6 }}>CPU candidates auto-pass on their Debate turn — they don't have a strategy for this phase.</p>
              </div>
              <StatesOverview game={game} myId={viewerId} />
              <DebatePanel game={game} myId={viewerId} mutate={mutate} />
              <div className="wrap" style={{ textAlign: "right", padding: 0, marginTop: -6 }}>
                {game.debateResolved ? (
                  <button className="btn lg gold" onClick={() => mutate((g) => { g.stage = "cardplay"; g.cardPlayStartedAt = Date.now(); return g; })}>Move to Card Play →</button>
                ) : (
                  <p style={{ opacity: 0.7 }}>Waiting for this round's Debate turn order to finish…</p>
                )}
              </div>
            </div>
          )}

          {game.phase === "round" && game.stage === "cardplay" && (() => {
            const submittedCount = Object.values(game.submitted || {}).filter(Boolean).length;
            if (submittedCount >= 5) {
              return <div className="wrap"><EventBanner game={game} /><StandingsPanel game={game} /><ResultsPanel game={game} myId={game.players[0].id} isHost={true} mutate={mutate} localMode /></div>;
            }
            const pendingHumans = game.players.filter((p) => !p.isBot && !(game.submitted || {})[p.id]);
            if (pendingHumans.length) {
              const rs = pendingHumans.find((p) => p.id === revealSeat);
              if (rs) return <div className="wrap"><EventBanner game={game} /><StandingsPanel game={game} /><CardPlayPanel game={game} myId={rs.id} mutate={(fn) => { mutate(fn); setRevealSeat(null); }} /></div>;
              return <><div className="wrap"><StandingsPanel game={game} /></div><PassScreen pending={pendingHumans} onReveal={setRevealSeat} label="Your hand and plays stay face-down until everyone has submitted." /></>;
            }
            return <div className="wrap"><EventBanner game={game} /><StandingsPanel game={game} /><div className="card-panel">Waiting on CPU candidates to play…</div></div>;
          })()}

          {game.phase === "consolidation" && <ConsolidationScreen game={game} isHost={true} mutate={mutate} />}

          {game.phase === "end" && <EndScreen game={game} />}
        </>
      )}

      {active && game && (
        <div className="wrap">
          <div className="log">{(game.log || []).slice(-8).map((l, i) => <div key={i}>› {l}</div>)}</div>
        </div>
      )}
    </div>
  );
}
