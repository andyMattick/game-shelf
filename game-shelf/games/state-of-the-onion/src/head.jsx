/* ============================================================
   STATE OF THE ONION — Game Shelf edition (a game by Andy Mattick)
   Built from Andy's original claude.ai artifact (src-original/state-of-the-onion.jsx). The screens, text, cards,
   colors and the Onion Patch map are his; this file is compiled to ui.js by tools/build.sh (esbuild, no JSX in the
   browser) and runs on React from vendor/react.js.
   What the shelf port changed:
   - The rules moved to engine.js (pure, seeded) and the bots to bots.js. Screens send JSON actions
     (act({ t: 'submit', plays })) instead of changing the shared document in place.
   - window.storage became the shelf's online rooms (net.js): room codes, a lobby, join by code. The Chair is the
     room's host and the only screen that runs the CPU candidates and the Chair's buttons, as before.
   - New for the shelf: vs bots and pass-and-play setups, pause / save / continue (save.js), a status bar that says
     what to do next and plays every bot move as short beats (Skip, Fast bots), and the arcade result.
   Hidden info: the room document can be read by anyone who knows how (the kit has no private state), so hands are
   hidden by the screens only, as in the original. Fine for a friendly table; see README.md.
   ============================================================ */
const { useState, useEffect, useRef, useCallback } = React;
const O = window.ONION, B = window.ONION_BOTS, SIM = window.ONION_SIM;
const {
  ISSUES, REGIONS, COLORS, PARTY_NAMES, TIE_CYCLE, WEIGHTS, TIER_LABEL, DECK, DECK_MAP, DEBATE_MAP,
  MINORITY_TOKEN_SCHEDULE, MINORITY_VOTE_BONUS_SCHEDULE, MINORITY_REGION_DISCOUNT, FIT_QUALITY, ZONE_ORDER,
  hierarchyForState, landslideState, bonusForCount, eligibleStates, debateOrder, clamp19, zoneOf, fitQuality, wheelTiebreakInfo, clone,
  isMinorityEligible, resolveState, resolveRound, regionBreakdown, findNudgeOpportunities,
} = O;
const { BOT_NAMES, botPersonality } = B;
// why a button is greyed out, in one line (checklists for blocked actions)
const whyNot = (have, need) => `✗ This costs ${need} token${need === 1 ? "" : "s"}; you have ${have}.`;
const soundOn = () => { try { return localStorage.getItem("soo:sound") !== "off"; } catch (e) { return true; } };

