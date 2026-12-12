/* State of the Onion, a game by Andy Mattick. Built from src/*.jsx by tools/build.sh: edit those, not this file. */
(() => {
  const { useState, useEffect, useRef, useCallback } = React;
  const O = window.ONION;
  const B = window.ONION_BOTS;
  const SIM = window.ONION_SIM;
  const {
    ISSUES,
    REGIONS,
    COLORS,
    PARTY_NAMES,
    TIE_CYCLE,
    WEIGHTS,
    TIER_LABEL,
    DECK,
    DECK_MAP,
    DEBATE_MAP,
    MINORITY_TOKEN_SCHEDULE,
    MINORITY_VOTE_BONUS_SCHEDULE,
    MINORITY_REGION_DISCOUNT,
    FIT_QUALITY,
    ZONE_ORDER,
    hierarchyForState,
    bonusForCount,
    eligibleStates,
    debateOrder,
    clamp19,
    zoneOf,
    fitQuality,
    wheelTiebreakInfo,
    clone,
    isMinorityEligible,
    resolveState,
    resolveRound,
    regionBreakdown,
    findNudgeOpportunities
  } = O;
  const { BOT_NAMES, botPersonality } = B;
  const whyNot = (have, need) => `✗ This costs ${need} token${need === 1 ? "" : "s"}; you have ${have}.`;
  const soundOn = () => {
    try {
      return localStorage.getItem("soo:sound") !== "off";
    } catch (e) {
      return true;
    }
  };
  const zoneLabel = { anti: "Anti — lowest wins", neutral: "Neutral — closest to 5 wins", pro: "Pro — highest wins" };
  const zoneIcon = { anti: "▼", neutral: "◆", pro: "▲" };
  const zoneColor = { anti: "var(--zoneAnti)", neutral: "var(--zoneNeutral)", pro: "var(--zonePro)" };
  function ZoneTag({ stance, showLabel }) {
    const z = zoneOf(stance);
    return /* @__PURE__ */ React.createElement("span", { style: { color: zoneColor[z], fontWeight: 700 } }, zoneIcon[z], showLabel ? ` ${zoneLabel[z]}` : "");
  }
  const zoneBg = { anti: "rgba(61,107,122,0.13)", neutral: "rgba(143,106,31,0.13)", pro: "rgba(163,74,31,0.13)" };
  function zoneBlockStyle(stance, extra) {
    const z = zoneOf(stance);
    return { background: zoneBg[z], borderLeft: `4px solid ${zoneColor[z]}`, ...extra };
  }
  function colorList(colors) {
    if (colors.length === 0) return /* @__PURE__ */ React.createElement("i", null, "nobody");
    return colors.map((c, i) => /* @__PURE__ */ React.createElement(React.Fragment, { key: c }, i > 0 && ", ", /* @__PURE__ */ React.createElement("b", { style: { color: `var(--${c})` } }, c)));
  }
  function ZoneLegend() {
    return /* @__PURE__ */ React.createElement("div", { className: "row", style: { gap: 14, flexWrap: "wrap", fontSize: 11, background: "#fff", border: "1.5px solid var(--ink)", borderRadius: 6, padding: "5px 10px", marginBottom: 8 } }, /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 700, opacity: 0.7 } }, "Color key:"), ["anti", "neutral", "pro"].map((z) => /* @__PURE__ */ React.createElement("span", { key: z, style: { display: "inline-flex", alignItems: "center", gap: 4 } }, /* @__PURE__ */ React.createElement("span", { style: { width: 11, height: 11, borderRadius: 3, background: zoneColor[z], display: "inline-block", border: "1px solid var(--ink)" } }), /* @__PURE__ */ React.createElement("b", { style: { color: zoneColor[z] } }, zoneIcon[z]), " ", zoneLabel[z])));
  }
  let _audioCtx = null;
  function getAudioCtx() {
    try {
      if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (_audioCtx.state === "suspended") _audioCtx.resume();
      return _audioCtx;
    } catch (e) {
      return null;
    }
  }
  function playTone(freq, startDelay = 0, duration = 0.14, type = "sine", volume = 0.18) {
    if (!soundOn()) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + startDelay;
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(1e-3, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch (e) {
    }
  }
  function playLockInSound() {
    playTone(660, 0, 0.09);
    playTone(880, 0.08, 0.13);
  }
  function playStageCompleteSound() {
    playTone(523, 0, 0.1);
    playTone(659, 0.09, 0.1);
    playTone(784, 0.18, 0.22);
  }
  function playHurryUpSound() {
    playTone(300, 0, 0.1, "square", 0.14);
    playTone(300, 0.16, 0.1, "square", 0.14);
  }
  const FONT_STYLE = `
@font-face { font-family:'Anton'; src:url(fonts/Anton-Regular.ttf) format('truetype'); font-display:swap; }
@font-face { font-family:'Plex Serif'; src:url(fonts/IBMPlexSerif-Regular.ttf) format('truetype'); font-weight:400; font-display:swap; }
@font-face { font-family:'Plex Serif'; src:url(fonts/IBMPlexSerif-Italic.ttf) format('truetype'); font-weight:400; font-style:italic; font-display:swap; }
@font-face { font-family:'Plex Serif'; src:url(fonts/IBMPlexSerif-Bold.ttf) format('truetype'); font-weight:600 700; font-display:swap; }
@font-face { font-family:'JetBrains Mono'; src:url(fonts/JetBrainsMono-Regular.ttf) format('truetype'); font-weight:400; font-display:swap; }
@font-face { font-family:'JetBrains Mono'; src:url(fonts/JetBrainsMono-Bold.ttf) format('truetype'); font-weight:700; font-display:swap; }
.soo * { box-sizing: border-box; }
.soo {
  --paper: #ece3cd; --paper2: #e2d7ba; --ink: #241f1a; --navy: #1e3a5f; --navy2:#16324e;
  --gold: #b8892b; --gold2:#8f6a1f;
  --RED:#a6362c; --BLUE:#3d7fc4; --GREEN:#47643a; --BLACK:#2a2a2a; --YELLOW:#c9922c;
  --zoneAnti:#3d6b7a; --zoneNeutral:#8f6a1f; --zonePro:#a34a1f;
  background: var(--paper);
  background-image: radial-gradient(circle at 20% 10%, rgba(30,58,95,0.05), transparent 40%), radial-gradient(circle at 85% 90%, rgba(184,137,43,0.08), transparent 45%);
  color: var(--ink);
  font-family: 'Plex Serif', Georgia, serif;
  min-height: 100vh;
  padding: 0 0 60px 0;
}
.soo h1,.soo h2,.soo h3,.soo .display { font-family:'Anton', sans-serif; letter-spacing:0.02em; text-transform:uppercase; }
.soo .mono { font-family:'JetBrains Mono', monospace; }
.masthead { background: var(--navy); color: var(--paper); padding: 22px 20px 26px; text-align:center; border-bottom: 6px solid var(--gold); position:relative; }
.masthead h1 { font-size: clamp(28px,6vw,46px); margin:0; line-height:1; }
.masthead .sub { font-family:'Plex Serif', Georgia, serif; font-style:italic; opacity:0.85; margin-top:6px; font-size:14px; }
.wrap { max-width: 900px; margin: 0 auto; padding: 20px 16px; }
.card-panel { background: #fbf6e9; border:2px solid var(--ink); border-radius: 4px; padding:18px; margin-bottom:16px; box-shadow: 4px 4px 0 rgba(36,31,26,0.15); }
.btn { font-family:'Anton',sans-serif; letter-spacing:0.03em; text-transform:uppercase; background: var(--navy); color:#fff; border:2px solid var(--ink); border-radius:3px; padding:10px 18px; cursor:pointer; font-size:14px; transition: transform .1s; }
.btn:hover { transform: translateY(-1px); }
.btn:disabled { opacity:0.4; cursor:not-allowed; }
.btn.gold { background: var(--gold); color: var(--ink); }
.btn.outline { background:transparent; color: var(--navy); }
.btn.sm { padding:6px 10px; font-size:11px; }
.btn.lg { padding:18px 36px; font-size:22px; box-shadow: 3px 3px 0 rgba(36,31,26,0.4); }
.input { font-family:'Plex Serif', Georgia, serif; padding:9px 10px; border:2px solid var(--ink); border-radius:3px; background:#fff; width:100%; font-size:15px; }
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
  const ColorBadge = ({ color, small }) => /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: `var(--${color})`, color: "#fff", borderColor: "#241f1a" } }, color);
  const Pin = ({ color, children }) => /* @__PURE__ */ React.createElement("div", { className: "pin", style: { background: color ? `var(--${color})` : "#8a8375" } }, children);
  function MiniCard({ color, issues, caption, highlight }) {
    return /* @__PURE__ */ React.createElement("div", { style: { width: 200 } }, /* @__PURE__ */ React.createElement("div", { className: "hand-card", style: { width: 200, "--card-color": `var(--${color})` } }, /* @__PURE__ */ React.createElement("div", { className: "card-window" }, /* @__PURE__ */ React.createElement("span", { className: "pip tl" }, color[0]), /* @__PURE__ */ React.createElement("span", { className: "pip br" }, color[0]), /* @__PURE__ */ React.createElement("div", { className: "card-watermark" }, color[0]), /* @__PURE__ */ React.createElement("div", { className: "card-title" }, color), /* @__PURE__ */ React.createElement("div", { className: "card-rule" }), issues.map((it, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "issue-row", style: zoneBlockStyle(it.stance, { outline: highlight === i ? "2px dashed var(--gold)" : "none" }) }, /* @__PURE__ */ React.createElement("b", null, i + 1, "."), " ", ISSUES[it.issue], " — stance ", it.stance, " ", /* @__PURE__ */ React.createElement(ZoneTag, { stance: it.stance }))))), caption && /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, textAlign: "center", opacity: 0.8, marginTop: 4 } }, caption));
  }
  function HowToPlayModal({ open, onClose }) {
    const [tab, setTab] = useState(0);
    if (!open) return null;
    const sampleIssues = [{ issue: 1, stance: 1 }, { issue: 10, stance: 3 }, { issue: 6, stance: 1 }];
    const playedIssues = [{ issue: 6, stance: 7 }, { issue: 10, stance: 5 }, { issue: 1, stance: 9 }];
    const tabs = ["Anatomy of a Card", "State vs. Candidate", "Tiebreakers", "Minority Catch-Up"];
    return /* @__PURE__ */ React.createElement("div", { style: { position: "fixed", inset: 0, background: "rgba(36,31,26,0.7)", zIndex: 1e3, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }, onClick: onClose }, /* @__PURE__ */ React.createElement("div", { className: "soo", style: { maxWidth: 780, width: "100%", maxHeight: "90vh", overflowY: "auto", padding: 0 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "wrap", style: { padding: 16 } }, /* @__PURE__ */ React.createElement("div", { className: "card-panel", style: { marginBottom: 12 } }, /* @__PURE__ */ React.createElement("div", { className: "row", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("h2", { style: { margin: 0 } }, "How This Deck Works"), /* @__PURE__ */ React.createElement("button", { className: "btn sm outline", onClick: onClose }, "Close ✕")), /* @__PURE__ */ React.createElement("div", { className: "row", style: { marginTop: 8, borderBottom: "2px solid var(--ink)", paddingBottom: 2 } }, tabs.map((t, i) => /* @__PURE__ */ React.createElement("span", { key: t, className: `tab ${tab === i ? "active" : ""}`, style: { cursor: "pointer" }, onClick: () => setTab(i) }, t)))), tab === 0 && /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 0 } }, "Anatomy of a Card"), /* @__PURE__ */ React.createElement("div", { className: "row", style: { alignItems: "flex-start", gap: 24 } }, /* @__PURE__ */ React.createElement(MiniCard, { color: "RED", issues: sampleIssues, highlight: null }), /* @__PURE__ */ React.createElement("div", { style: { flex: "1 1 240px", fontSize: 13 } }, /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("b", null, "Color:"), " which of the 5 coalitions this card belongs to (RED / BLUE / GREEN / BLACK / YELLOW)."), /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("b", null, "Position (1, 2, 3):"), " only matters when a ", /* @__PURE__ */ React.createElement("b", null, "State"), ' shows this card — it sets which issue is most important. 2nd + 3rd place combined always outweigh 1st, so a State can still flip on its "smaller" issues.'), /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("b", null, "Stance (1–9):"), " where this side stands on the issue. The zone icon tells you how it's judged:"), /* @__PURE__ */ React.createElement("p", { style: { paddingLeft: 12 } }, zoneIcon.anti, " Anti (1–3) — ", /* @__PURE__ */ React.createElement("b", null, "lowest"), " stance wins", /* @__PURE__ */ React.createElement("br", null), zoneIcon.neutral, " Neutral (4–6) — ", /* @__PURE__ */ React.createElement("b", null, "closest to 5"), " wins", /* @__PURE__ */ React.createElement("br", null), zoneIcon.pro, " Pro (7–9) — ", /* @__PURE__ */ React.createElement("b", null, "highest"), " stance wins")))), tab === 1 && /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 0 } }, "The Same Card Means Two Different Things"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Every card in the deck can show up two ways — as the State itself, or as a card a candidate plays against it. Same layout, very different job:"), /* @__PURE__ */ React.createElement("div", { className: "row", style: { gap: 24, marginTop: 10, alignItems: "flex-start" } }, /* @__PURE__ */ React.createElement(MiniCard, { color: "RED", issues: sampleIssues, caption: "As a STATE: this sets the board. Issue order = importance. Each stance is the target zone everyone is judged against." }), /* @__PURE__ */ React.createElement(MiniCard, { color: "RED", issues: playedIssues, caption: "As a CANDIDATE's play: order doesn't matter here — only which issues match the State. Each stance is where THIS candidate personally stands." })), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Worked example using the cards above — State wants Issue 1 (Kale Rights) low (Anti, stance 1), Issue 2 (Alien Asparagus) low (Anti, stance 3), Issue 3 (Corn Maze) low (Anti, stance 1). The candidate played Corn Maze at 7, Alien Asparagus at 5, Kale Rights at 9 — all high, the exact opposite of what this Anti State wants. They'll lose all three issues unless every other candidate plays even higher."), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Every round mints exactly ", /* @__PURE__ */ React.createElement("b", null, "1 ★ Big State"), ", several Medium States, and the rest Small — never five random coin-flips. The Big State is always the round's clear prize; each State shows its tier right at the top so you always know what's actually worth fighting for.")), tab === 2 && /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 0 } }, "Tiebreakers"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "One unified 3-step procedure, used identically whether it's a tie on a single issue or a tie between coalitions for a whole State:"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "1. Number"), " — whoever has the higher qualifying value wins outright. Most ties end here."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "2. Coalition Color"), " — still tied? Compare colors on the State's own tie order, read around a fixed wheel:"), /* @__PURE__ */ React.createElement("div", { className: "row", style: { justifyContent: "center", margin: "10px 0" } }, TIE_CYCLE.map((c, i) => /* @__PURE__ */ React.createElement(React.Fragment, { key: c }, /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: `var(--${c})`, color: "#fff" } }, c), i < TIE_CYCLE.length - 1 && /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.5 } }, "›"))), /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.5 } }, "› (loops back to ", TIE_CYCLE[0], ")")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "A GREEN State ties off GREEN › YELLOW › BLACK › BLUE › RED. For a State-level tie between coalitions, this is nearly always where it resolves — different coalitions always have different colors."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "3. Card Color"), " — still tied (teammates sharing a coalition, or identical Chaos colors)? Compare the actual color of the card each tied side played, same wheel."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "4. Still tied after all three?"), " No winner. The value banks forward — to the same issue slot next round, or the next State in that region for a whole-State deadlock — stacking until someone finally claims it."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "Independent Rule (step 4, last resort only):"), " if a tie is still unresolved even after Coalition Color and Card Color, a solo (never-merged) candidate in that final knot gets the nod over any coalition. An earlier version made this the very first tiebreak step — simulation showed ties are common enough in play that doing it first dominated the whole game almost entirely, so it's now deliberately the rarest, last-resort step instead."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, opacity: 0.8 } }, "State-level wins are decided coalition-first: each coalition's combined votes at that State are compared, not individuals. The highest-scoring member of the winning coalition personally takes the token and the credit — if two teammates tie there, Coalition Color can't help (same coalition), so it steps straight to Card Color, then cumulative personal votes as a last resort.")), tab === 3 && /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 0 } }, "Minority Catch-Up"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Every coalition tied for ", /* @__PURE__ */ React.createElement("b", null, "fewest members"), " gets a standing bonus every round — win or lose, it doesn't matter who's ahead on votes. In a 5-player game that can mean more than one minority at once (e.g. a 2-1-1-1 split has three)."), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", fontSize: 12, borderCollapse: "collapse", marginTop: 6 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, ["Round", "1", "2", "3", "4", "5"].map((h) => /* @__PURE__ */ React.createElement("th", { key: h, style: { borderBottom: "2px solid var(--ink)", padding: 4, textAlign: "left" } }, h)))), /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { padding: 4 } }, /* @__PURE__ */ React.createElement("b", null, "Tokens / member")), MINORITY_TOKEN_SCHEDULE.map((v, i) => /* @__PURE__ */ React.createElement("td", { key: i, style: { padding: 4 } }, v))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { padding: 4 } }, /* @__PURE__ */ React.createElement("b", null, "Vote bonus")), MINORITY_VOTE_BONUS_SCHEDULE.map((v, i) => /* @__PURE__ */ React.createElement("td", { key: i, style: { padding: 4 } }, v > 0 ? `+${v}v` : "—"))))), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, marginTop: 10 } }, "A minority coalition also needs ", /* @__PURE__ */ React.createElement("b", null, "1 fewer State"), " per region-bonus tier (2/3/4 States instead of 3/4/5 for +4v/+10v/+20v)."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "No graduation:"), " every non-coalition faction keeps getting the catch-up for the rest of the game, win or lose — the coalition is the only faction that never qualifies."), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "Game Mode:"), " chosen once, at setup. ", /* @__PURE__ */ React.createElement("b", null, "Coalition"), " is everything above. ", /* @__PURE__ */ React.createElement("b", null, "Chaos"), " skips the Consolidation checkpoint entirely — all 5 players stay independent the whole game, and none of the minority mechanics ever come into play."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "Debate Phase:"), " also toggled at setup, independent of Game Mode. Off means every round skips straight to Card Play."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "Mulligan:"), " once per Round, during Card Play, you may discard 2 cards from your hand to draw 1 new one — a net loss of 1 card in the moment, refilled by the normal top-up at the start of next Round. A small, bounded way to escape a genuinely bad hand without letting anyone optimize every round."), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "Debate, in brief:"), " one shared Ballot card is drawn each round — a State is only a legal target if it has at least one matching issue. One shared action is also drawn from a 6-card pool (Swap States, Vote Grab, Lock Out a Candidate, Redraw & Decide, Rally the Base, Token Grab). Exclusive actions go to whoever's lowest in votes first — first to act claims it, nobody else gets a turn. Universal actions give everyone a turn, highest votes first."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, "Cost:"), " free if the State's own color is yours, or if the Region is wide open (nobody's claimed anything there). Otherwise it's tiered by how locked-down the Region already is, on top of a base cost that escalates round by round (1/2/3/4 for Rounds 2-5): the base cost to contest someone with mere advantage there, +1 to break into a Region someone's actually banking control-bonus on, and +2 — the priciest tier — to reinforce a Region ", /* @__PURE__ */ React.createElement("i", null, "you"), " already lead. Acting on your own turf isn't a discount here, it's the most expensive option on the board.")))));
  }
  function Splash({ onContinue }) {
    return /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "card-panel", style: { maxWidth: 560, margin: "0 auto" } }, /* @__PURE__ */ React.createElement("h2", { style: { marginTop: 0 } }, "New here? Here's the idea."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 14 } }, "You're a vegetable running for President. Four other candidates are too. Whoever ends up with the most votes after 5 rounds wins."), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("h3", { style: { fontSize: 16 } }, "How a round works"), /* @__PURE__ */ React.createElement("ol", { style: { fontSize: 14, paddingLeft: 20, lineHeight: 1.6 } }, /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("b", null, "5 States open up."), " Each one wants something different — some want you Anti on an issue, some Pro, some right down the middle."), /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("b", null, "You have a hand of cards."), " Each card is a position you could take on 3 issues at once. Play a card at a State if your position there is a good match."), /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("b", null, "Whoever's closest to what a State wants, wins it."), " Winning States earns you votes and builds control over that State's Region."), /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("b", null, "After Round 1"), ", whoever's doing worst can team up with whoever's just above them — that's the only alliance that ever forms, and it's the only time it happens."), /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("b", null, "After Round 5"), ", most total votes wins. If you ended up in a team, the top vote-getter on that team becomes President — the rest get Cabinet roles.")), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, opacity: 0.8 } }, "There's more underneath this — tiebreaks, a Debate phase, a bit of fraud risk — but you don't need to know it all before you start. The game will prompt you when something needs a decision, and ", /* @__PURE__ */ React.createElement("b", null, '"How to Play"'), " in the top corner has the full details any time you want to check something mid-game."), /* @__PURE__ */ React.createElement("button", { className: "btn gold", style: { marginTop: 10 }, onClick: onContinue }, "Got it — let's play")));
  }
  function PassScreen({ pending, onReveal, label }) {
    return /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "card-panel", style: { textAlign: "center" } }, /* @__PURE__ */ React.createElement("h3", null, "Pass the Device"), /* @__PURE__ */ React.createElement("p", { style: { opacity: 0.8 } }, label || "This step is private. Hand the device to the candidate below, then reveal."), /* @__PURE__ */ React.createElement("div", { className: "row", style: { justifyContent: "center" } }, pending.map((p) => /* @__PURE__ */ React.createElement("button", { key: p.id, className: "btn gold", onClick: () => onReveal(p.id) }, "I am ", p.name, " — Show My Screen")))));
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
        const s = SIM.runSims(count, noMerge, Date.now() >>> 0);
        setStats(s);
        setRunning(false);
      }, 30);
    };
    return /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h2", null, "Simulation Mode"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, opacity: 0.85 } }, "Runs full 5-bot games headlessly (no UI, no pass screens) and reports aggregate stats. Good for spotting balance issues fast."), /* @__PURE__ */ React.createElement("div", { className: "row", style: { marginBottom: 10 } }, /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 140 }, value: count, onChange: (e) => setCount(Number(e.target.value)) }, /* @__PURE__ */ React.createElement("option", { value: 20 }, "20 games"), /* @__PURE__ */ React.createElement("option", { value: 50 }, "50 games"), /* @__PURE__ */ React.createElement("option", { value: 100 }, "100 games"), /* @__PURE__ */ React.createElement("option", { value: 250 }, "250 games")), /* @__PURE__ */ React.createElement("button", { className: "btn gold", disabled: running, onClick: run }, running ? "Running…" : "Run Simulations")), /* @__PURE__ */ React.createElement("label", { className: "row", style: { marginBottom: 10, fontSize: 13 } }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: noMerge, onChange: (e) => setNoMerge(e.target.checked) }), "Pure Chaos comparison — skip Consolidation entirely, all 5 players stay independent the whole game"), stats && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("b", null, stats.n), " games simulated", stats.noMerge ? " (Pure Chaos — no merge)" : "", "."), /* @__PURE__ */ React.createElement("p", null, "Solo (never-merged) winner: ", /* @__PURE__ */ React.createElement("b", null, (stats.soloWinRate * 100).toFixed(1), "%"), " of games"), /* @__PURE__ */ React.createElement("p", null, "Average surviving factions at game end: ", /* @__PURE__ */ React.createElement("b", null, stats.avgFinalFactionCount.toFixed(2)), " (out of 5 starting Independent)"), /* @__PURE__ */ React.createElement("p", null, "Average winning margin (1st vs 2nd place): ", /* @__PURE__ */ React.createElement("b", null, stats.avgMargin.toFixed(1), "v")), /* @__PURE__ */ React.createElement("p", null, "Average winner/President personal votes: ", /* @__PURE__ */ React.createElement("b", null, stats.avgPresidentVotes.toFixed(1), "v")), /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "Who actually wins"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Winner was ever the sole leader: ", /* @__PURE__ */ React.createElement("b", null, (stats.leaderWinRate * 100).toFixed(1), "%"), " of games"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Winner was ever forced to roll up from last place: ", /* @__PURE__ */ React.createElement("b", null, (stats.underdogWinRate * 100).toFixed(1), "%"), " of games"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, opacity: 0.7 } }, "Neither (joined a leader without ever leading or rolling up): ", (stats.neitherWinRate * 100).toFixed(1), "% — note these can overlap across a merged coalition, so the three won't necessarily sum to 100%."), !stats.noMerge ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "Win rate by pre-merge standing (mutually exclusive, sums to ~100%)"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "1st place (stayed solo): ", /* @__PURE__ */ React.createElement("b", null, (stats.rank1WinRate * 100).toFixed(1), "%")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "2nd place (stayed solo): ", /* @__PURE__ */ React.createElement("b", null, (stats.rank2WinRate * 100).toFixed(1), "%")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "3rd place (stayed solo): ", /* @__PURE__ */ React.createElement("b", null, (stats.rank3WinRate * 100).toFixed(1), "%")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "The merged Coalition (4th + 5th): ", /* @__PURE__ */ React.createElement("b", null, (stats.coalitionWinRate * 100).toFixed(1), "%")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.6 } }, 'Since exactly one merge ever happens, every player ends up in exactly one of these four groups — a "fair share by headcount" baseline would be ~20% each for 1st/2nd/3rd and ~40% for the Coalition (2 of 5 starting players).'), /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "States won per game, by bucket (out of 25 total)"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75 } }, "Raw State-win count, not vote value — a State win is credited once to whichever faction wins it, regardless of headcount, so fair share is 25 States ÷ 4 factions = ", /* @__PURE__ */ React.createElement("b", null, "6.25 each"), ", not scaled by coalition size. This checks whether one bucket is winning more individual State contests outright, separate from whether they happened to win bigger ones."), stats.avgStateWinsByBucket && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "1st place: ", /* @__PURE__ */ React.createElement("b", null, stats.avgStateWinsByBucket.rank1.toFixed(2)), " States/game"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "2nd place: ", /* @__PURE__ */ React.createElement("b", null, stats.avgStateWinsByBucket.rank2.toFixed(2)), " States/game"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "3rd place: ", /* @__PURE__ */ React.createElement("b", null, stats.avgStateWinsByBucket.rank3.toFixed(2)), " States/game"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Coalition: ", /* @__PURE__ */ React.createElement("b", null, stats.avgStateWinsByBucket.coalition.toFixed(2)), " States/game")), /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "Who's leading, round by round"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75 } }, "% of games each bucket holds the vote lead at the end of that round — not who wins, just who's ahead in the moment."), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", fontSize: 12, borderCollapse: "collapse", marginTop: 6 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4, textAlign: "left" } }, "Round"), /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4 } }, "1st"), /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4 } }, "2nd"), /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4 } }, "3rd"), /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4 } }, "Coalition"))), /* @__PURE__ */ React.createElement("tbody", null, stats.leaderByRound.map((row, i) => /* @__PURE__ */ React.createElement("tr", { key: i }, /* @__PURE__ */ React.createElement("td", { style: { padding: 4 } }, i + 1), /* @__PURE__ */ React.createElement("td", { style: { padding: 4, textAlign: "center" } }, ((row.rank1 || 0) * 100).toFixed(0), "%"), /* @__PURE__ */ React.createElement("td", { style: { padding: 4, textAlign: "center" } }, ((row.rank2 || 0) * 100).toFixed(0), "%"), /* @__PURE__ */ React.createElement("td", { style: { padding: 4, textAlign: "center" } }, ((row.rank3 || 0) * 100).toFixed(0), "%"), /* @__PURE__ */ React.createElement("td", { style: { padding: 4, textAlign: "center" } }, ((row.coalition || 0) * 100).toFixed(0), "%"))))), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, marginTop: 6 } }, "Average number of times the lead actually changes hands per game: ", /* @__PURE__ */ React.createElement("b", null, stats.avgLeadChanges.toFixed(2)))) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "Win rate by Round 1 finishing rank (Pure Chaos — no merge at all)"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75 } }, "Fair share with 5 always-independent players would be 20% each. This isolates whether an early lead alone predicts the winner, with the coalition asymmetry removed entirely."), stats.chaosRankWinRates && stats.chaosRankWinRates.map((rate, i) => /* @__PURE__ */ React.createElement("p", { key: i, style: { fontSize: 13 } }, "Round 1 rank ", i + 1, ": ", /* @__PURE__ */ React.createElement("b", null, (rate * 100).toFixed(1), "%"))), /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "States won per game, by Round 1 rank (out of 25 total)"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75 } }, "Raw State-win count, not vote value — fair share would be 5.0 each. This checks whether one rank is winning more individual State contests outright, separate from whether they happened to win bigger ones."), stats.avgChaosStateWinsByRank && stats.avgChaosStateWinsByRank.map((v, i) => /* @__PURE__ */ React.createElement("p", { key: i, style: { fontSize: 13 } }, "Round 1 rank ", i + 1, ": ", /* @__PURE__ */ React.createElement("b", null, v.toFixed(2)), " States/game")), /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "Who's leading, round by round"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75 } }, "% of games each Round 1 rank holds the vote lead at the end of that round — not who wins, just who's ahead in the moment."), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", fontSize: 12, borderCollapse: "collapse", marginTop: 6 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4, textAlign: "left" } }, "Round"), /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4 } }, "1st"), /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4 } }, "2nd"), /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4 } }, "3rd"), /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4 } }, "4th"), /* @__PURE__ */ React.createElement("th", { style: { borderBottom: "2px solid var(--ink)", padding: 4 } }, "5th"))), /* @__PURE__ */ React.createElement("tbody", null, stats.leaderByRound.map((row, i) => /* @__PURE__ */ React.createElement("tr", { key: i }, /* @__PURE__ */ React.createElement("td", { style: { padding: 4 } }, i + 1), /* @__PURE__ */ React.createElement("td", { style: { padding: 4, textAlign: "center" } }, ((row.rank1 || 0) * 100).toFixed(0), "%"), /* @__PURE__ */ React.createElement("td", { style: { padding: 4, textAlign: "center" } }, ((row.rank2 || 0) * 100).toFixed(0), "%"), /* @__PURE__ */ React.createElement("td", { style: { padding: 4, textAlign: "center" } }, ((row.rank3 || 0) * 100).toFixed(0), "%"), /* @__PURE__ */ React.createElement("td", { style: { padding: 4, textAlign: "center" } }, ((row.rank4 || 0) * 100).toFixed(0), "%"), /* @__PURE__ */ React.createElement("td", { style: { padding: 4, textAlign: "center" } }, ((row.rank5 || 0) * 100).toFixed(0), "%"))))), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, marginTop: 6 } }, "Average number of times the lead actually changes hands per game: ", /* @__PURE__ */ React.createElement("b", null, stats.avgLeadChanges.toFixed(2)))), /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "Where the winning score came from"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75 } }, "Average breakdown of the winning coalition's final score — exhaustive and non-overlapping, sums to the total."), (() => {
      const total = stats.avgPersonalVotes + stats.avgCoalitionVotes + stats.avgTokenVotes + stats.avgRegionVotes;
      const pct = (v) => total > 0 ? (v / total * 100).toFixed(0) : "0";
      return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "President's own issue votes: ", /* @__PURE__ */ React.createElement("b", null, stats.avgPersonalVotes.toFixed(1), "v"), " (", pct(stats.avgPersonalVotes), "%)"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Rest of coalition's issue votes: ", /* @__PURE__ */ React.createElement("b", null, stats.avgCoalitionVotes.toFixed(1), "v"), " (", pct(stats.avgCoalitionVotes), "%)"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Leftover tokens converted: ", /* @__PURE__ */ React.createElement("b", null, stats.avgTokenVotes.toFixed(1), "v"), " (", pct(stats.avgTokenVotes), "%)"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Regional control bonus: ", /* @__PURE__ */ React.createElement("b", null, stats.avgRegionVotes.toFixed(1), "v"), " (", pct(stats.avgRegionVotes), "%)"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.6 } }, "Total: ", total.toFixed(1), "v"));
    })(), /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "Winning color rate"), /* @__PURE__ */ React.createElement("div", { className: "row" }, Object.entries(stats.colorWins).sort((a, b) => b[1] - a[1]).map(([c, n]) => /* @__PURE__ */ React.createElement("span", { key: c, className: "badge", style: { background: `var(--${c})`, color: "#fff" } }, c, ": ", n, " (", (n / stats.n * 100).toFixed(0), "%)"))), /* @__PURE__ */ React.createElement("h4", { style: { margin: "10px 0 4px" } }, "Regional bonus tier hits (across all regions/games)"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "+4v (3 states): ", stats.regionTierHits[4] || 0, " · +10v (4 states): ", stats.regionTierHits[10] || 0, " · +20v (5 states): ", stats.regionTierHits[20] || 0))));
  }
  function HandGrid({ ids }) {
    return /* @__PURE__ */ React.createElement("div", { className: "row" }, ids.map((id) => {
      const c = DECK_MAP[id];
      return /* @__PURE__ */ React.createElement("div", { key: id, className: "hand-card", style: { "--card-color": `var(--${c.color})` } }, /* @__PURE__ */ React.createElement("div", { className: "card-window" }, /* @__PURE__ */ React.createElement("span", { className: "pip tl" }, c.color[0]), /* @__PURE__ */ React.createElement("span", { className: "pip br" }, c.color[0]), /* @__PURE__ */ React.createElement("div", { className: "card-watermark" }, c.color[0]), /* @__PURE__ */ React.createElement("div", { className: "card-title" }, c.color), /* @__PURE__ */ React.createElement("div", { className: "card-rule" }), c.issues.map((it, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "issue-row", style: { ...zoneBlockStyle(it.stance), display: "flex", alignItems: "center", gap: 6 } }, /* @__PURE__ */ React.createElement("span", { className: "mono", style: { fontSize: 17, fontWeight: 700, color: zoneColor[zoneOf(it.stance)], lineHeight: 1, minWidth: 18, textAlign: "center" } }, it.stance), /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement(ZoneTag, { stance: it.stance }), " ", ISSUES[it.issue])))));
    }));
  }
  function EventBanner({ game }) {
    const ev = game.event;
    const mb = game.minorityBonuses || [];
    const eligible = game.minorityColors || [];
    return /* @__PURE__ */ React.createElement("div", null, ev && /* @__PURE__ */ React.createElement("div", { className: "card-panel", style: { background: "var(--navy)", color: "#fff" } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, opacity: 0.6, letterSpacing: "0.08em" } }, "EVENT DECK"), /* @__PURE__ */ React.createElement("h3", { style: { margin: 0 } }, "Round ", game.round, " — ", ev.name), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, marginTop: 8, opacity: 0.9 } }, ev.desc, ev.targetRegion ? ` (${ev.targetRegion})` : "")), eligible.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "card-panel", style: { background: "var(--gold)", color: "var(--ink)" } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, opacity: 0.6, letterSpacing: "0.08em" } }, "MINORITY CATCH-UP (every non-coalition faction, escalates every round, lasts the whole game)"), /* @__PURE__ */ React.createElement("p", { style: { margin: 0, fontSize: 13 } }, eligible.map((c) => /* @__PURE__ */ React.createElement(ColorBadge, { key: c, color: c })), " ", eligible.length > 1 ? "are" : "is", " this round's minorit", eligible.length > 1 ? "ies" : "y", " — ", /* @__PURE__ */ React.createElement("b", null, mb.length ? `+${mb[0].bonus}v` : "no vote bonus yet"), " on every issue won.")));
  }
  function StateIssueList({ state, editableIdx, onPick, carryover, myColor, event, assignedCard }) {
    const hierarchy = hierarchyForState(state);
    const weights = state.weights || WEIGHTS;
    const myRank = myColor ? hierarchy.indexOf(myColor) : -1;
    const zoneBonusEvent = (event == null ? void 0 : event.type) === "voteBonusZone" ? event : null;
    const coveredIssueIds = assignedCard ? new Set(assignedCard.issues.map((ci) => ci.issue)) : null;
    return /* @__PURE__ */ React.createElement("div", { className: "hand-card", "data-sid": state.id, style: { "--card-color": `var(--${state.color})`, width: "100%", minHeight: 0, outline: assignedCard ? "4px solid #2f7d4f" : "none", outlineOffset: 2 } }, assignedCard && /* @__PURE__ */ React.createElement("div", { style: {
      position: "absolute",
      top: -12,
      right: -12,
      width: 34,
      height: 34,
      borderRadius: "50%",
      background: "#2f7d4f",
      border: "2.5px solid var(--ink)",
      color: "#fff",
      fontSize: 20,
      fontWeight: 700,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 6
    }, title: `A ${assignedCard.color} card is assigned here` }, "✓"), /* @__PURE__ */ React.createElement("div", { className: "card-window", style: assignedCard ? { background: "linear-gradient(#fdf8ec, #fdf8ec), linear-gradient(rgba(47,125,79,0.12), rgba(47,125,79,0.12))", backgroundBlendMode: "normal" } : void 0 }, /* @__PURE__ */ React.createElement("span", { className: "pip tl" }, state.color[0]), /* @__PURE__ */ React.createElement("span", { className: "pip br" }, state.color[0]), /* @__PURE__ */ React.createElement("div", { className: "card-watermark" }, state.color[0]), /* @__PURE__ */ React.createElement("div", { className: "row", style: { marginBottom: 6, paddingLeft: 22 } }, /* @__PURE__ */ React.createElement("span", { className: "card-title", style: { fontSize: 14 } }, state.color, " State"), state.tier && /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: state.tier === "big" ? "var(--gold)" : "#fff", color: "var(--ink)", border: "2px solid var(--ink)" } }, TIER_LABEL[state.tier]), assignedCard && /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: "#2f7d4f", color: "#fff" } }, "✓ ", assignedCard.color, " card assigned")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, opacity: 0.75, marginBottom: 6 } }, "Tie order: ", hierarchy.join(" > ")), myRank >= 0 && (() => {
      const { beats, losesTo } = wheelTiebreakInfo(myColor, state);
      return /* @__PURE__ */ React.createElement("div", { style: {
        fontSize: 12,
        fontWeight: 700,
        marginBottom: 6,
        padding: "5px 8px",
        borderRadius: 4,
        background: myRank === 0 ? "var(--gold)" : myRank === hierarchy.length - 1 ? "#f6d9d5" : "#eee",
        color: "var(--ink)"
      } }, /* @__PURE__ */ React.createElement("div", { style: { marginBottom: 2 } }, myRank === 0 ? "⚡" : myRank === hierarchy.length - 1 ? "⚠" : "•", " Tiebreaker 1 — Candidate Color"), /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 400, fontSize: 11 } }, "You beat: ", colorList(beats), ". You lose to: ", colorList(losesTo), "."));
    })(), state.issues.map((it, idx) => {
      const carry = (carryover == null ? void 0 : carryover[idx]) || 0;
      const struck = state.removedIssueIdx === idx;
      const eventHit = zoneBonusEvent && zoneOf(it.stance) === zoneBonusEvent.zone;
      const isPicked = editableIdx === idx;
      const covered = coveredIssueIds && coveredIssueIds.has(it.issue);
      return /* @__PURE__ */ React.createElement("div", { key: idx, className: "issue-pill", style: zoneBlockStyle(it.stance, {
        opacity: struck ? 0.55 : 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
        outline: covered ? "2.5px solid #2f7d4f" : isPicked ? "2px solid var(--gold)" : eventHit ? "2px solid var(--gold)" : struck ? "2px solid #a6362c" : "none",
        background: covered ? "rgba(47,125,79,0.16)" : struck ? "rgba(166,54,44,0.14)" : void 0
      }) }, /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("b", null, idx + 1, "."), " ", ISSUES[it.issue], " ", /* @__PURE__ */ React.createElement("span", { className: "mono", style: { opacity: 0.75 } }, "(", it.stance, ")"), " ", /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.7 } }, "(", /* @__PURE__ */ React.createElement(ZoneTag, { stance: it.stance, showLabel: true }), ", worth ", weights[idx], "v", carry > 0 ? ` +${carry} carryover = ${weights[idx] + carry}v` : "", ")"), state.locked[idx] && /* @__PURE__ */ React.createElement("span", { className: "mono", style: { color: "#a6362c" } }, " LOCKED"), struck && /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: "#a6362c", color: "#fff", marginLeft: 6 } }, "✕ STRUCK FROM RECORD"), eventHit && /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: "var(--gold)", color: "var(--ink)", marginLeft: 6 } }, "⭐ ", event.name, ": +", event.bonus, "v"), covered && /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: "#2f7d4f", color: "#fff", marginLeft: 6 } }, "✓ your card covers this")), onPick && /* @__PURE__ */ React.createElement("button", { className: `btn sm ${isPicked ? "gold" : "outline"}`, style: { padding: "1px 8px", fontSize: 10, flexShrink: 0 }, onClick: () => onPick(idx) }, isPicked ? "✓ Focused" : "🎯 Focus"));
    })));
  }
  function RegionControlStrip({ game, region }) {
    const breakdown = regionBreakdown(game)[region] || {};
    const entries = Object.entries(breakdown).sort((a, b) => b[1].count - a[1].count);
    if (entries.length === 0) {
      return /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, opacity: 0.6, margin: "2px 0 8px" } }, "No States claimed here yet this game.");
    }
    return /* @__PURE__ */ React.createElement("div", { className: "region-control-strip" }, entries.map(([color, d]) => /* @__PURE__ */ React.createElement("span", { key: color, className: "region-control-chip" }, /* @__PURE__ */ React.createElement("span", { className: "swatch", style: { background: `var(--${color})` } }), color, " × ", d.count)));
  }
  function RegionSpace({ game, region, children }) {
    const ev = game.event;
    const isTargeted = (ev == null ? void 0 : ev.targetRegion) === region;
    const eventStyle = isTargeted ? { borderColor: ev.type === "doubleRegion" ? "var(--gold)" : "var(--navy)", borderWidth: 4 } : {};
    return /* @__PURE__ */ React.createElement("div", { className: "region-space", style: eventStyle }, /* @__PURE__ */ React.createElement("div", { className: "row", style: { alignItems: "flex-start", gap: 12, marginBottom: 8 } }, /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ React.createElement("div", { className: "region-name" }, region), isTargeted && /* @__PURE__ */ React.createElement("div", { className: "badge", style: { background: ev.type === "doubleRegion" ? "var(--gold)" : "var(--navy)", color: ev.type === "doubleRegion" ? "var(--ink)" : "#fff", marginBottom: 4 } }, ev.type === "doubleRegion" ? `⭐ ${ev.name} — States here count double toward control` : `❄ ${ev.name} — no Debate action may target here`), /* @__PURE__ */ React.createElement(RegionControlStrip, { game, region })), /* @__PURE__ */ React.createElement(RegionControlBar, { game, region, width: 104 })), children);
  }
  function DebatePanel({ game, myId, act }) {
    var _a, _b, _c, _d, _e, _f;
    const me = game.players.find((p) => p.id === myId);
    const def = DEBATE_MAP[game.debateActionId];
    const order = debateOrder(game);
    const turnPlayer = order[game.debateTurnIdx];
    const isMyTurn = !game.debateResolved && (turnPlayer == null ? void 0 : turnPlayer.id) === myId;
    const ballotCard = game.debateBallotCard;
    const eligible = eligibleStates(game).filter((s) => !O.frozen(game, s));
    const eligibleIdx = eligible.map((s) => game.states.indexOf(s));
    const targetable = game.states.map((s, i) => i).filter((i) => !O.frozen(game, game.states[i]));
    const [stateIdx, setStateIdx] = useState((_b = (_a = eligibleIdx[0]) != null ? _a : targetable[0]) != null ? _b : 0);
    const [otherStateIdx, setOtherStateIdx] = useState((_d = (_c = eligibleIdx[1]) != null ? _c : eligibleIdx[0]) != null ? _d : 0);
    const [color, setColor] = useState("");
    const drawnReplacement = game.redraw && game.redraw.playerId === myId ? game.redraw.card : null;
    const availableLockoutColors = COLORS.filter((c) => !(game.lockedOutColors || []).includes(c));
    const noValidTargets = (def == null ? void 0 : def.needsEligible) && eligible.length === 0;
    const noValidSwapPair = (def == null ? void 0 : def.needsTwoStates) && eligible.length < 2;
    const noValidColors = (def == null ? void 0 : def.needsColor) && availableLockoutColors.length === 0;
    const primaryState = (def == null ? void 0 : def.needsTwoStates) || (def == null ? void 0 : def.needsEligible) ? game.states[stateIdx] : (def == null ? void 0 : def.needsState) ? game.states[stateIdx] : null;
    const swapPartner = (def == null ? void 0 : def.needsTwoStates) ? game.states[otherStateIdx] : null;
    const cost = !me ? 0 : (def == null ? void 0 : def.needsTwoStates) ? Math.max(O.debateCost(game, me, primaryState), O.debateCost(game, me, swapPartner)) : O.debateCost(game, me, primaryState);
    const draw = () => act({ t: "redrawDraw", stateIdx });
    const finalizeRedraw = (swapIn) => act({ t: "redrawDecide", swap: swapIn });
    const useIt = () => act({ t: "debateAct", stateIdx, otherStateIdx, color });
    const pass = () => act({ t: "debatePass" });
    if (((_e = game.event) == null ? void 0 : _e.type) === "noDebate") {
      return /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h3", null, "Debate Phase"), /* @__PURE__ */ React.createElement("div", { style: { background: "#f6d9d5", border: "3px solid #a6362c", borderRadius: 6, padding: 14, textAlign: "center" } }, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 18, fontWeight: 700, color: "#a6362c", margin: 0 } }, "🤐 Gag Order"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, margin: "4px 0 0" } }, "No Debate actions may be used this round — skip straight to Card Play using the button below.")));
    }
    if (!def) return null;
    return /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement(MyStatusBar, { game, myId }), /* @__PURE__ */ React.createElement("h3", null, "Debate Phase"), ballotCard && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75, marginBottom: 4 } }, "This round's shared Ballot card — a State is only a legal target if it has at least one matching issue:"), /* @__PURE__ */ React.createElement("div", { className: "hand-card", style: { "--card-color": `var(--${ballotCard.color})`, marginBottom: 10 } }, /* @__PURE__ */ React.createElement("div", { className: "card-window" }, /* @__PURE__ */ React.createElement("span", { className: "pip tl" }, ballotCard.color[0]), /* @__PURE__ */ React.createElement("span", { className: "pip br" }, ballotCard.color[0]), /* @__PURE__ */ React.createElement("div", { className: "card-watermark" }, ballotCard.color[0]), /* @__PURE__ */ React.createElement("div", { className: "card-title" }, ballotCard.color), /* @__PURE__ */ React.createElement("div", { className: "card-rule" }), ballotCard.issues.map((it, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "issue-row", style: zoneBlockStyle(it.stance) }, /* @__PURE__ */ React.createElement(ZoneTag, { stance: it.stance }), " ", ISSUES[it.issue], " ", /* @__PURE__ */ React.createElement("span", { className: "mono", style: { opacity: 0.7 } }, "· ", it.stance))))), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, opacity: 0.7, marginTop: -6, marginBottom: 10 } }, "Eligible States right now: ", eligible.length > 0 ? eligible.map((s) => s.region).join(", ") : "none", ".")), /* @__PURE__ */ React.createElement("div", { style: { background: "#f4ecd8", border: "2px solid var(--ink)", borderRadius: 4, padding: "8px 10px", marginBottom: 10 } }, /* @__PURE__ */ React.createElement("b", null, "This round's Debate action: ", def.name), /* @__PURE__ */ React.createElement("span", { className: "badge", style: { marginLeft: 8, background: def.category === "exclusive" ? "var(--gold)" : "#fff", border: "1.5px solid var(--ink)" } }, def.category === "exclusive" ? "One player only — lowest votes go first" : "Everyone gets a turn — highest votes go first"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, margin: "4px 0 0" } }, def.desc)), game.debateResolved ? /* @__PURE__ */ React.createElement("p", { style: { opacity: 0.75 } }, "Debate is done for this round.") : !isMyTurn ? /* @__PURE__ */ React.createElement("p", null, "Waiting on ", /* @__PURE__ */ React.createElement("b", null, turnPlayer == null ? void 0 : turnPlayer.name), game.redraw ? " (looking at a replacement card)" : "", "…") : /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "It's your turn."), (noValidTargets || noValidSwapPair) && /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, color: "#a6362c" } }, "Not enough eligible States for this action right now — nothing to do but pass."), noValidColors && /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, color: "#a6362c" } }, "Every color has already been Locked Out once this game — nothing left to target."), def.id === "swapstates" && !noValidSwapPair && /* @__PURE__ */ React.createElement("div", { className: "row", style: { marginBottom: 8 } }, /* @__PURE__ */ React.createElement("label", null, "Swap: ", /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 200 }, value: stateIdx, onChange: (e) => setStateIdx(Number(e.target.value)) }, eligible.map((s) => /* @__PURE__ */ React.createElement("option", { key: s.id, value: game.states.indexOf(s) }, s.region)))), /* @__PURE__ */ React.createElement("label", null, "with: ", /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 200 }, value: otherStateIdx, onChange: (e) => setOtherStateIdx(Number(e.target.value)) }, eligible.filter((s) => game.states.indexOf(s) !== stateIdx).map((s) => /* @__PURE__ */ React.createElement("option", { key: s.id, value: game.states.indexOf(s) }, s.region))))), def.id === "redraw" && !noValidTargets && /* @__PURE__ */ React.createElement("div", { style: { marginBottom: 8 } }, /* @__PURE__ */ React.createElement("label", null, "State: ", /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 200 }, value: stateIdx, disabled: !!drawnReplacement, onChange: (e) => setStateIdx(Number(e.target.value)) }, eligible.map((s) => /* @__PURE__ */ React.createElement("option", { key: s.id, value: game.states.indexOf(s) }, s.region)))), !drawnReplacement ? /* @__PURE__ */ React.createElement("div", { style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("button", { className: "btn sm outline", onClick: draw }, "Draw a Replacement Card (free to look)")) : /* @__PURE__ */ React.createElement("div", { style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75 } }, "Current card vs. the draw — swap in costs ", cost, " token", cost === 1 ? "" : "s", ", keeping the original is free."), /* @__PURE__ */ React.createElement("div", { className: "row", style: { alignItems: "flex-start" } }, /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, fontWeight: 700, margin: "0 0 4px" } }, "Current"), /* @__PURE__ */ React.createElement(StateIssueList, { state: game.states[stateIdx], carryover: (_f = game.carryover) == null ? void 0 : _f[game.states[stateIdx].region] })), /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, fontWeight: 700, margin: "0 0 4px" } }, "Drawn"), /* @__PURE__ */ React.createElement("div", { className: "hand-card", style: { "--card-color": `var(--${drawnReplacement.color})` } }, /* @__PURE__ */ React.createElement("div", { className: "card-window" }, /* @__PURE__ */ React.createElement("span", { className: "pip tl" }, drawnReplacement.color[0]), /* @__PURE__ */ React.createElement("span", { className: "pip br" }, drawnReplacement.color[0]), /* @__PURE__ */ React.createElement("div", { className: "card-watermark" }, drawnReplacement.color[0]), /* @__PURE__ */ React.createElement("div", { className: "card-title" }, drawnReplacement.color), /* @__PURE__ */ React.createElement("div", { className: "card-rule" }), drawnReplacement.issues.map((it, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "issue-row", style: zoneBlockStyle(it.stance) }, /* @__PURE__ */ React.createElement(ZoneTag, { stance: it.stance }), " ", ISSUES[it.issue], " ", /* @__PURE__ */ React.createElement("span", { className: "mono", style: { opacity: 0.7 } }, "· ", it.stance))))))), /* @__PURE__ */ React.createElement("div", { className: "row", style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("button", { className: "btn sm", disabled: me.tokens < cost, onClick: () => finalizeRedraw(true) }, "Swap It In (", cost, " token", cost === 1 ? "" : "s", ")"), /* @__PURE__ */ React.createElement("button", { className: "btn sm outline", onClick: () => finalizeRedraw(false) }, "Keep Original (free)")))), (def.id === "rally" || def.id === "lockout") && /* @__PURE__ */ React.createElement("div", { className: "row", style: { marginBottom: 8 } }, /* @__PURE__ */ React.createElement("label", null, "State: ", /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 200 }, value: stateIdx, onChange: (e) => setStateIdx(Number(e.target.value)) }, targetable.map((i) => /* @__PURE__ */ React.createElement("option", { key: game.states[i].id, value: i }, game.states[i].region)))), def.id === "lockout" && !noValidColors && /* @__PURE__ */ React.createElement("select", { className: "input", value: color, onChange: (e) => setColor(e.target.value), style: { width: 160 } }, /* @__PURE__ */ React.createElement("option", { value: "" }, "— pick a color —"), availableLockoutColors.map((c) => /* @__PURE__ */ React.createElement("option", { key: c, value: c }, c)))), def.id !== "redraw" && /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("button", { className: "btn lg", disabled: noValidTargets || noValidSwapPair || noValidColors || me.tokens < cost || def.id === "lockout" && !color, onClick: useIt }, "Use It (", cost, " token", cost === 1 ? "" : "s", ")"), /* @__PURE__ */ React.createElement("button", { className: "btn lg outline", onClick: pass }, "Pass")), def.id !== "redraw" && me.tokens < cost && /* @__PURE__ */ React.createElement("p", { className: "why-not", style: { fontSize: 13, color: "#a6362c", marginTop: 6 } }, whyNot(me.tokens, cost)), def.id === "lockout" && !color && !noValidColors && /* @__PURE__ */ React.createElement("p", { className: "why-not", style: { fontSize: 13, opacity: 0.8, marginTop: 6 } }, "Pick a color to lock out first."), def.id === "redraw" && !drawnReplacement && /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("button", { className: "btn lg outline", onClick: pass }, "Pass"))), me && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("h4", { style: { margin: "4px 0" } }, "Your Hand"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, opacity: 0.7, marginTop: -2, marginBottom: 6 } }, "Worth checking before Debate wraps — see if any of these are worth saving for Card Play instead."), /* @__PURE__ */ React.createElement(HandGrid, { ids: me.hand })));
  }
  function MyStatusBar({ game, myId }) {
    var _a;
    const me = game.players.find((p) => p.id === myId);
    if (!me) return null;
    const level = (((_a = game.nudgeCount) == null ? void 0 : _a[me.id]) || 0) + 1;
    return /* @__PURE__ */ React.createElement("div", { className: "row", style: { background: "#f4ecd8", border: "2px solid var(--ink)", borderRadius: 4, padding: "6px 10px", fontSize: 12, marginBottom: 10, gap: 14 } }, /* @__PURE__ */ React.createElement("span", null, "🪙 ", /* @__PURE__ */ React.createElement("b", null, me.tokens), " tokens"), /* @__PURE__ */ React.createElement("span", null, "Nudge Level: ", /* @__PURE__ */ React.createElement("b", { style: { color: level > 1 ? "#a6362c" : "inherit" } }, level), " ", level > 1 ? `(caught on a roll of ${Math.min(level, 5)} or below — a 6 is always safe; carries over until you're caught and withdraw)` : "(a clean slate)"), isMinorityEligible(game, me.coalition) && /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: "var(--gold)", color: "var(--ink)" } }, "★ minority"));
  }
  function Timer({ startedAt, durationSec = 300, onTick }) {
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
      const t = setInterval(() => setNow(Date.now()), 1e3);
      return () => clearInterval(t);
    }, []);
    const remaining = startedAt ? Math.max(0, durationSec - Math.floor((now - startedAt) / 1e3)) : null;
    useEffect(() => {
      if (onTick) onTick(remaining);
    }, [remaining, onTick]);
    if (!startedAt) return null;
    const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
    const ss = String(remaining % 60).padStart(2, "0");
    return /* @__PURE__ */ React.createElement("div", { className: "badge mono", style: { background: remaining <= 30 ? "var(--RED)" : "var(--navy)", color: "#fff", fontSize: 14 } }, remaining > 0 ? `⏱ ${mm}:${ss}` : "⏱ Time's up!");
  }
  function CardPreview({ card, state, carry }) {
    const weights = state.weights || WEIGHTS;
    const matches = state.issues.map((it, idx) => {
      const entry = card.issues.find((ic) => ic.issue === it.issue);
      if (!entry || state.removedIssueIdx === idx) return null;
      const mode = zoneOf(it.stance);
      const w = weights[idx] + ((carry == null ? void 0 : carry[idx]) || 0);
      let strong;
      if (mode === "anti") strong = entry.stance <= 3;
      else if (mode === "pro") strong = entry.stance >= 7;
      else strong = Math.abs(entry.stance - 5) <= 1;
      return { idx, issue: it.issue, mode, stance: entry.stance, w, strong };
    }).filter(Boolean);
    if (!matches.length) return /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, opacity: 0.7 } }, "This card shares no issues with that State — you can still play it, but it can't score there.");
    return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, marginTop: 4 } }, matches.map((m) => /* @__PURE__ */ React.createElement("div", { key: m.idx, style: { color: m.strong ? "var(--navy)" : "#7a6f5c" } }, "Issue ", m.idx + 1, " (", ISSUES[m.issue], "): your stance ", m.stance, " is ", m.strong ? "well-positioned" : "a stretch", " for ", zoneLabel[m.mode], " — up to ", m.w, "v if you win it.")));
  }
  function issueMatches(issueId, states) {
    return states.filter((s) => s.issues.some((si) => si.issue === issueId)).map((s) => {
      const idx = s.issues.findIndex((x) => x.issue === issueId);
      return { region: s.region, mode: zoneOf(s.issues[idx].stance), stateId: s.id, issueIdx: idx };
    });
  }
  function CardPlayPanel({ game, myId, act }) {
    var _a, _b;
    const me = game.players.find((p) => p.id === myId);
    const [assign, setAssign] = useState(() => Object.fromEntries(me.hand.map((id) => [id, ""])));
    const [focusStateId, setFocusStateId] = useState(null);
    const [focusIssueIdx, setFocusIssueIdx] = useState(null);
    const [focusCardId, setFocusCardId] = useState(null);
    const [mulliganPicks, setMulliganPicks] = useState([]);
    const submitted = !!((_a = game.submitted) == null ? void 0 : _a[myId]);
    const usedStates = new Set(Object.values(assign).filter(Boolean));
    const playedCount = me.hand.filter((id) => assign[id]).length;
    const focusedState = focusStateId ? game.states.find((s) => s.id === focusStateId) : null;
    const focusedCard = focusCardId ? DECK_MAP[focusCardId] : null;
    const [phoneTab, setPhoneTab] = useState("states");
    const narrow = () => typeof window !== "undefined" && (window.innerWidth <= 820 || window.innerHeight <= 500);
    const toTab = (t) => {
      if (narrow()) {
        setPhoneTab(t);
        const el = document.querySelector(".cp-switch");
        if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
      }
    };
    const focusState = (stateId) => {
      toTab("cards");
      setFocusStateId((prev) => prev === stateId && focusIssueIdx === null ? null : stateId);
      setFocusIssueIdx(null);
      setFocusCardId(null);
    };
    const focusIssue = (stateId, idx) => {
      toTab("cards");
      setFocusCardId(null);
      if (focusStateId === stateId && focusIssueIdx === idx) {
        setFocusStateId(null);
        setFocusIssueIdx(null);
        return;
      }
      setFocusStateId(stateId);
      setFocusIssueIdx(idx);
    };
    const focusCard = (cardId) => {
      toTab("states");
      setFocusStateId(null);
      setFocusIssueIdx(null);
      setFocusCardId((prev) => prev === cardId ? null : cardId);
    };
    const clearFocus = () => {
      setFocusStateId(null);
      setFocusIssueIdx(null);
      setFocusCardId(null);
    };
    const usedMulligan = !!((_b = game.mulligansUsed) == null ? void 0 : _b[myId]);
    useEffect(() => {
      const handler = (e) => {
        if (narrow()) setPhoneTab("states");
        setFocusStateId(e.detail);
        setFocusIssueIdx(null);
        setFocusCardId(null);
      };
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
      act({ t: "mulligan", discard: [discarded1, discarded2] });
      setAssign((prev) => {
        const next = { ...prev };
        delete next[discarded1];
        delete next[discarded2];
        return next;
      });
      setMulliganPicks([]);
    };
    const submit = () => {
      const plays = {};
      me.hand.forEach((cid) => {
        if (assign[cid]) plays[cid] = assign[cid];
      });
      act({ t: "submit", plays });
    };
    const submittedCount = Object.values(game.submitted || {}).filter(Boolean).length;
    const [remaining, setRemaining] = useState(null);
    const warnedRef = useRef(false);
    const handleTick = useCallback((r) => {
      setRemaining(r);
      if (r !== null && r <= 30 && r > 0 && !warnedRef.current) {
        warnedRef.current = true;
        playHurryUpSound();
      }
      if (r !== null && r > 30) warnedRef.current = false;
    }, []);
    return /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement(MyStatusBar, { game, myId }), /* @__PURE__ */ React.createElement("div", { className: "row", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("h3", { style: { margin: 0 } }, "Card Play"), /* @__PURE__ */ React.createElement(Timer, { startedAt: game.cardPlayStartedAt, onTick: handleTick })), remaining !== null && remaining <= 30 && remaining > 0 && !submitted && /* @__PURE__ */ React.createElement("div", { style: { background: "var(--RED)", color: "#fff", border: "3px solid var(--ink)", borderRadius: 6, padding: "8px 12px", marginBottom: 8, textAlign: "center", fontWeight: 700, fontSize: 15 } }, "⏰ Choose quickly! Only ", remaining, "s left this round."), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, submittedCount, " / 5 candidates have submitted."), submitted ? /* @__PURE__ */ React.createElement("p", null, "You're locked in. Waiting on the others…") : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", marginBottom: 10 } }, /* @__PURE__ */ React.createElement("button", { className: "btn lg gold", onClick: submit }, "✓ Lock In My Plays")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, opacity: 0.85 } }, "Five States are open this round. Placing a card is optional — anything you don't play carries into next round's hand (up to a max of 8 cards)."), /* @__PURE__ */ React.createElement(ZoneLegend, null), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75 } }, "Click ", /* @__PURE__ */ React.createElement("b", null, "Focus whole State"), ", or click any single issue on a State, to see — right on your hand cards — which issues fit well there and which don't. Only one focus is active at a time, and it clears the moment you assign a card."), /* @__PURE__ */ React.createElement("div", { className: "cp-switch", role: "tablist" }, /* @__PURE__ */ React.createElement("button", { role: "tab", "aria-selected": phoneTab === "states", onClick: () => setPhoneTab("states") }, "The 5 States"), /* @__PURE__ */ React.createElement("button", { role: "tab", "aria-selected": phoneTab === "cards", onClick: () => setPhoneTab("cards") }, "My cards (", playedCount, "/", me.hand.length, " placed)")), /* @__PURE__ */ React.createElement("div", { className: "cardplay-columns" }, /* @__PURE__ */ React.createElement("div", { className: `cardplay-states ${phoneTab !== "states" ? "phone-off" : ""}` }, game.states.map((s) => {
      var _a2;
      const isFocused = focusStateId === s.id && focusIssueIdx === null;
      return /* @__PURE__ */ React.createElement("div", { key: s.id, id: `state-${s.id}`, style: focusStateId === s.id ? {
        outline: "3px solid var(--gold)",
        outlineOffset: 2,
        borderRadius: 10,
        position: "sticky",
        top: 0,
        zIndex: 5,
        background: "var(--paper)",
        paddingBottom: 4
      } : void 0 }, /* @__PURE__ */ React.createElement(RegionSpace, { game, region: s.region }, /* @__PURE__ */ React.createElement("div", { style: { textAlign: "right", marginBottom: 4 } }, /* @__PURE__ */ React.createElement("button", { className: `btn sm ${isFocused ? "gold" : "outline"}`, onClick: () => focusState(s.id) }, isFocused ? "✓ Focused (whole State)" : "Focus whole State")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 10, opacity: 0.65, marginTop: -2, marginBottom: 4 } }, "Or click a single issue below to focus just that one, or focus one of your own cards to see it matched against every State at once."), focusedCard && (() => {
        const cardMatches = focusedCard.issues.map((ci, ii) => {
          const pos = s.issues.findIndex((si) => si.issue === ci.issue);
          if (pos < 0) return null;
          return { cardIssueIdx: ii, statePos: pos, fit: fitQuality(ci.stance, zoneOf(s.issues[pos].stance)) };
        }).filter(Boolean);
        return /* @__PURE__ */ React.createElement("div", { style: { background: cardMatches.length ? "#fff3cf" : "#eee", border: `2px solid ${cardMatches.length ? "var(--gold)" : "var(--ink)"}`, borderRadius: 4, padding: "6px 9px", marginBottom: 8 } }, /* @__PURE__ */ React.createElement("b", { style: { fontSize: 12 } }, "🎯 ", cardMatches.length, " of 3 issues from your focused ", focusedCard.color, " card match here"), cardMatches.map((m) => /* @__PURE__ */ React.createElement("div", { key: m.cardIssueIdx, style: { fontSize: 11, marginTop: 3 } }, /* @__PURE__ */ React.createElement("span", { style: { color: m.fit.color, fontWeight: 700 } }, m.fit.icon, " ", m.fit.label), " — ", ISSUES[focusedCard.issues[m.cardIssueIdx].issue])));
      })(), /* @__PURE__ */ React.createElement(StateIssueList, { state: s, carryover: (_a2 = game.carryover) == null ? void 0 : _a2[s.region], myColor: me.coalition, event: game.event, onPick: (idx) => focusIssue(s.id, idx), editableIdx: focusStateId === s.id ? focusIssueIdx : null, assignedCard: (() => {
        const cid = Object.keys(assign).find((k) => assign[k] === s.id);
        return cid ? DECK_MAP[cid] : null;
      })() })));
    })), /* @__PURE__ */ React.createElement("div", { className: `cardplay-hand ${phoneTab !== "cards" ? "phone-off" : ""}` }, /* @__PURE__ */ React.createElement("h4", { style: { margin: "4px 0" } }, "Your Cards (", playedCount, " of ", me.hand.length, " placed)"), /* @__PURE__ */ React.createElement("div", { style: { background: usedMulligan ? "#eee" : "#f4ecd8", border: "2px solid var(--ink)", borderRadius: 4, padding: "6px 9px", marginBottom: 8 } }, usedMulligan ? /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, margin: 0, opacity: 0.7 } }, "✓ Mulligan already used this Round — refills at the top of next Round.") : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, margin: "0 0 4px" } }, /* @__PURE__ */ React.createElement("b", null, "🔄 Mulligan (once per Round):"), " pick 2 cards below to discard, draw 1 new one back — a net loss of 1 card now, refilled by the normal top-up next Round."), /* @__PURE__ */ React.createElement("div", { className: "row", style: { gap: 5, flexWrap: "wrap", marginBottom: 4 } }, me.hand.map((cid) => {
      const c = DECK_MAP[cid];
      const picked = mulliganPicks.includes(cid);
      return /* @__PURE__ */ React.createElement("button", { key: cid, className: "btn sm", style: { background: picked ? "var(--gold)" : "#fff", border: `1.5px solid var(--${c.color})`, color: "var(--ink)", padding: "2px 7px", fontSize: 11 }, onClick: () => toggleMulliganPick(cid) }, picked ? "✓ " : "", c.color[0], ": ", ISSUES[c.issues[0].issue].split(" ").slice(0, 2).join(" "));
    })), /* @__PURE__ */ React.createElement("button", { className: "btn sm gold", disabled: mulliganPicks.length !== 2, onClick: confirmMulligan }, "Discard ", mulliganPicks.length, "/2, Draw 1"))), focusedState ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, opacity: 0.7, marginTop: -2, marginBottom: 4 } }, "Focused on ", /* @__PURE__ */ React.createElement("b", null, focusedState.region), focusIssueIdx !== null ? /* @__PURE__ */ React.createElement(React.Fragment, null, " — just ", /* @__PURE__ */ React.createElement("b", null, ISSUES[focusedState.issues[focusIssueIdx].issue])) : null, " — crossed-out issues don't ", focusIssueIdx !== null ? "match this specific issue" : "appear there at all", ". Playable issues are rated ", /* @__PURE__ */ React.createElement("span", { style: { color: "#2f7d4f", fontWeight: 700 } }, "★ Good Fit"), ", ", /* @__PURE__ */ React.createElement("span", { style: { color: "#8f6a1f", fontWeight: 700 } }, "⚡ Worth a Shot"), ", or ", /* @__PURE__ */ React.createElement("span", { style: { color: "#a6362c", fontWeight: 700 } }, "✗ Terrible Fit"), ", each showing exactly how many votes that issue is worth here right now. ", /* @__PURE__ */ React.createElement("button", { className: "btn sm outline", style: { marginLeft: 4, padding: "1px 6px", fontSize: 10 }, onClick: clearFocus }, "Clear")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, opacity: 0.75, background: "#f4ecd8", border: "1.5px solid var(--ink)", borderRadius: 4, padding: "6px 8px", marginBottom: 8 } }, /* @__PURE__ */ React.createElement("b", null, "If two candidates play the exact same number here, the tie breaks in order:"), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 3 } }, /* @__PURE__ */ React.createElement("b", null, "Tiebreaker 1 — Candidate Color"), " — each candidate's own coalition color vs. this State's wheel (shown up on the State card)."), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("b", null, "Tiebreaker 2 — Issue Color"), " — only checked if Tiebreaker 1 is ", /* @__PURE__ */ React.createElement("i", null, "also"), " tied, which only happens between two ", /* @__PURE__ */ React.createElement("b", null, "teammates"), " on the same coalition. That's what each card's badge below shows."))) : /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, opacity: 0.7, marginTop: -2, marginBottom: 6 } }, "Issues that already appear on an open State show a fit rating — ", /* @__PURE__ */ React.createElement("span", { style: { color: "#2f7d4f", fontWeight: 700 } }, "★ Good"), ", ", /* @__PURE__ */ React.createElement("span", { style: { color: "#8f6a1f", fontWeight: 700 } }, "⚡ Worth a Shot"), ", or ", /* @__PURE__ */ React.createElement("span", { style: { color: "#a6362c", fontWeight: 700 } }, "✗ Terrible"), " — for each State it matches. Focus a State on the left for a cleaner, one-State-at-a-time view."), me.hand.map((id) => {
      var _a2;
      const c = DECK_MAP[id];
      const targetState = game.states.find((s) => s.id === assign[id]);
      const isCardFocused = focusCardId === id;
      const isAssigned = !!targetState;
      return /* @__PURE__ */ React.createElement(React.Fragment, { key: id }, /* @__PURE__ */ React.createElement("div", { className: "hand-card wide", style: { "--card-color": `var(--${c.color})`, marginBottom: 8, outline: isAssigned ? "4px solid #2f7d4f" : isCardFocused ? "3px solid var(--gold)" : "none", outlineOffset: 2 } }, isAssigned && /* @__PURE__ */ React.createElement("div", { style: {
        position: "absolute",
        top: -12,
        left: -12,
        width: 34,
        height: 34,
        borderRadius: "50%",
        background: "#2f7d4f",
        border: "2.5px solid var(--ink)",
        color: "#fff",
        fontSize: 20,
        fontWeight: 700,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 6
      }, title: `Assigned to ${targetState.region}` }, "✓"), /* @__PURE__ */ React.createElement("div", { className: "card-window", style: isAssigned ? { background: "linear-gradient(#fdf8ec, #fdf8ec), linear-gradient(rgba(47,125,79,0.14), rgba(47,125,79,0.14))", backgroundBlendMode: "normal" } : void 0 }, /* @__PURE__ */ React.createElement("div", { className: "row", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "row", style: { gap: 6 } }, /* @__PURE__ */ React.createElement("div", { className: "card-title", style: { textAlign: "left" } }, c.color), /* @__PURE__ */ React.createElement("button", { className: `btn sm ${isCardFocused ? "gold" : "outline"}`, style: { padding: "1px 8px", fontSize: 10 }, onClick: () => focusCard(id) }, isCardFocused ? "✓ Focused" : "🎯 Focus This Card"), isAssigned && /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: "#2f7d4f", color: "#fff" } }, "✓ Playing at ", targetState.region)), focusedState && (() => {
        const { rank, beats, losesTo, hierarchy: h } = wheelTiebreakInfo(c.color, focusedState);
        const badgeColor = rank === 0 ? "#2f7d4f" : rank === h.length - 1 ? "#a6362c" : "#8f6a1f";
        return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, background: "#fff", border: `1.5px solid ${badgeColor}`, borderRadius: 4, padding: "4px 7px", marginBottom: 6 } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, color: badgeColor } }, rank === 0 ? "🎯" : rank === h.length - 1 ? "🚫" : "•", " Tiebreaker 2 — Issue Color"), /* @__PURE__ */ React.createElement("div", null, "This issue beats: ", colorList(beats), ". Loses to: ", colorList(losesTo), "."));
      })(), c.issues.map((it, i) => {
        var _a3, _b2, _c, _d;
        const matches = issueMatches(it.issue, game.states);
        const hit = matches.length > 0;
        const rawIssuePos = focusedState ? focusedState.issues.findIndex((fi) => fi.issue === it.issue) : -1;
        const focusedIssuePos = focusedState && (focusIssueIdx === null || rawIssuePos === focusIssueIdx) ? rawIssuePos : -1;
        const focusedIssueMatch = focusedIssuePos >= 0 ? focusedState.issues[focusedIssuePos] : null;
        const playableHere = !focusedState || !!focusedIssueMatch;
        const focusedFit = focusedIssueMatch ? fitQuality(it.stance, zoneOf(focusedIssueMatch.stance)) : null;
        const focusedWeight = focusedIssuePos >= 0 ? (_b2 = (_a3 = focusedState.weights) == null ? void 0 : _a3[focusedIssuePos]) != null ? _b2 : WEIGHTS[focusedIssuePos] : null;
        const focusedCarry = focusedIssuePos >= 0 ? ((_d = (_c = game.carryover) == null ? void 0 : _c[focusedState.region]) == null ? void 0 : _d[focusedIssuePos]) || 0 : 0;
        return /* @__PURE__ */ React.createElement("div", { key: i, className: "issue-row", style: zoneBlockStyle(it.stance, {
          outline: focusedFit ? `2px solid ${focusedFit.color}` : "none",
          display: "flex",
          alignItems: "center",
          gap: 8,
          opacity: focusedState && !playableHere ? 0.4 : 1
        }) }, /* @__PURE__ */ React.createElement("span", { className: "mono", style: { fontSize: 20, fontWeight: 700, color: zoneColor[zoneOf(it.stance)], lineHeight: 1, minWidth: 22, textAlign: "center", textDecoration: focusedState && !playableHere ? "line-through" : "none" } }, it.stance), /* @__PURE__ */ React.createElement("span", { style: { textDecoration: focusedState && !playableHere ? "line-through" : "none" } }, /* @__PURE__ */ React.createElement(ZoneTag, { stance: it.stance }), " ", ISSUES[it.issue], !focusedState && hit && /* @__PURE__ */ React.createElement("span", { style: { marginLeft: 6, fontSize: 11, opacity: 0.85 } }, matches.map((m, mi) => {
          const f = fitQuality(it.stance, m.mode);
          return /* @__PURE__ */ React.createElement("span", { key: mi }, mi > 0 && ", ", /* @__PURE__ */ React.createElement("span", { style: { color: f.color, fontWeight: 700 } }, f.icon, " ", f.label), " at", " ", /* @__PURE__ */ React.createElement("button", { className: "btn sm outline", style: { padding: "0 5px", fontSize: 10 }, onClick: () => focusIssue(m.stateId, m.issueIdx) }, m.region, " 🎯"));
        })), focusedFit && /* @__PURE__ */ React.createElement("span", { style: { marginLeft: 6, fontSize: 11, fontWeight: 700, color: focusedFit.color } }, focusedFit.icon, " ", focusedFit.label, " · ", /* @__PURE__ */ React.createElement("span", { className: "mono" }, "worth ", focusedWeight, focusedCarry > 0 ? ` +${focusedCarry}` : "", "v"))));
      })), /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 190 }, value: assign[id] || "", onChange: (e) => {
        setAssign({ ...assign, [id]: e.target.value });
        if (e.target.value) clearFocus();
      } }, /* @__PURE__ */ React.createElement("option", { value: "" }, "— hold this card —"), game.states.filter((s) => {
        var _a3;
        return !((_a3 = s.silenced) == null ? void 0 : _a3[c.color]) && (!usedStates.has(s.id) || assign[id] === s.id);
      }).map((s) => /* @__PURE__ */ React.createElement("option", { key: s.id, value: s.id }, s.region)))))), targetState && /* @__PURE__ */ React.createElement(CardPreview, { card: c, state: targetState, carry: (_a2 = game.carryover) == null ? void 0 : _a2[targetState.region] }));
    }), /* @__PURE__ */ React.createElement("button", { className: "btn lg gold", onClick: submit }, "✓ Lock In My Plays")))));
  }
  function TiebreakNote({ tb }) {
    if (!tb) return null;
    if (tb.type === "hierarchy") {
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--navy)", marginTop: 2 } }, "⚖ Tiebreaker (issue, step 2 — Coalition Color): ", tb.tiedColors.map((c, i) => /* @__PURE__ */ React.createElement(React.Fragment, { key: c }, i > 0 && " vs ", /* @__PURE__ */ React.createElement(ColorBadge, { color: c }))), " were tied — decided by this State's tie order, ", /* @__PURE__ */ React.createElement(ColorBadge, { color: tb.resolvedBy }), " wins.");
    }
    if (tb.type === "cardColor") {
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--navy)", marginTop: 2 } }, "⚖ Tiebreaker (issue, step 3 — Card Color): still tied after Coalition Color — decided by the card colors played, ", tb.tiedColors.map((c, i) => /* @__PURE__ */ React.createElement(React.Fragment, { key: c }, i > 0 && " vs ", /* @__PURE__ */ React.createElement(ColorBadge, { color: c }))), ", ", /* @__PURE__ */ React.createElement(ColorBadge, { color: tb.resolvedBy }), " wins.");
    }
    if (tb.type === "soloFallback") {
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--gold2)", marginTop: 2 } }, "⚖ Independent Rule (issue, step 4 — last resort): still tied even after Coalition Color and Card Color — a solo candidate was in that final knot, so they get the nod outright.");
    }
    if (tb.type === "unbreakable") {
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "#a6362c", marginTop: 2 } }, "⚖ Unbreakable tie (issue): tied even after Number, Coalition Color, and Card Color — nobody scores this issue.");
    }
    return null;
  }
  function StateTiebreakNote({ tb, game }) {
    if (!tb) return null;
    const renderGroup = (gk) => {
      var _a, _b;
      const members = ((_b = (_a = game.coalitions) == null ? void 0 : _a[gk]) == null ? void 0 : _b.members) || [];
      const names = members.map((pid) => {
        var _a2;
        return (_a2 = game.players.find((p) => p.id === pid)) == null ? void 0 : _a2.name;
      }).filter(Boolean).join("+");
      return /* @__PURE__ */ React.createElement(React.Fragment, { key: gk }, /* @__PURE__ */ React.createElement(ColorBadge, { color: gk }), names && ` (${names})`);
    };
    if (tb.type === "coalitionColor") {
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--navy)", marginTop: 4 } }, "⚖ Tiebreaker (State, step 2 — Coalition Color): ", tb.tiedGroups.map((gk, i) => /* @__PURE__ */ React.createElement(React.Fragment, { key: gk }, i > 0 && " vs ", renderGroup(gk))), " tied on combined votes — decided by tie order, ", renderGroup(tb.resolvedBy), " wins.");
    }
    if (tb.type === "cardColor") {
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--navy)", marginTop: 4 } }, "⚖ Tiebreaker (State, step 3 — Card Color): ", tb.tiedGroups.map((gk, i) => /* @__PURE__ */ React.createElement(React.Fragment, { key: gk }, i > 0 && " vs ", renderGroup(gk))), " still tied after Coalition Color — decided by the best card color each played, ", renderGroup(tb.resolvedBy), " wins.");
    }
    if (tb.type === "soloFallbackState") {
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--gold2)", marginTop: 4 } }, "⚖ Independent Rule (State, step 4 — last resort): ", tb.tiedGroups.map((gk, i) => /* @__PURE__ */ React.createElement(React.Fragment, { key: gk }, i > 0 && " vs ", renderGroup(gk))), " still tied after Coalition Color and Card Color — a solo faction was among them, so ", renderGroup(tb.resolvedBy), " takes it outright.");
    }
    if (tb.type === "unresolved") {
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "#a6362c", marginTop: 4 } }, "⚖ Unresolved tie (State): ", tb.tiedGroups.map((gk, i) => /* @__PURE__ */ React.createElement(React.Fragment, { key: gk }, i > 0 && " vs ", renderGroup(gk))), " couldn't be separated even after all three tiebreak steps — deadlock, regional credit rolls forward.");
    }
    return null;
  }
  function ResultsPanel({ game, myId, isHost, act, actChair, localMode }) {
    var _a, _b, _c, _d;
    const resolutions = resolveRound(game);
    const ranking = [...game.players].sort((a, b) => b.personalVotes - a.personalVotes);
    const turnIdx = game.tokenTurnIdx || 0;
    const turnPlayer = ranking[turnIdx];
    const [issueIdx, setIssueIdx] = useState(0);
    const [dir, setDir] = useState(1);
    const [stateSel, setStateSel] = useState((_a = game.states[0]) == null ? void 0 : _a.id);
    const lastRoll = game.withdrawn && game.withdrawn.playerId === (turnPlayer == null ? void 0 : turnPlayer.id) ? { withdrawn: true, region: game.withdrawn.region, lostVotes: game.withdrawn.lostVotes } : game.lastRoll && game.lastRoll.playerId === (turnPlayer == null ? void 0 : turnPlayer.id) ? game.lastRoll : null;
    const nudgeLevel = (p) => {
      var _a2;
      return (((_a2 = game.nudgeCount) == null ? void 0 : _a2[p.id]) || 0) + 1;
    };
    useEffect(() => {
      var _a2;
      if (!turnPlayer) return;
      const validStates = game.states.filter((s) => s.plays[turnPlayer.id]);
      if (!validStates.some((s) => s.id === stateSel)) {
        setStateSel((_a2 = validStates[0]) == null ? void 0 : _a2.id);
      }
    }, [turnPlayer && turnPlayer.id]);
    const tp = turnPlayer && turnPlayer.id;
    const spend = () => act({ t: "nudge", stateId: stateSel, issueIdx, dir }, tp);
    const doubleDown = () => act({ t: "doubleDown" }, tp);
    const withdraw = () => act({ t: "withdraw" }, tp);
    const continueAfterWithdraw = () => act({ t: "continue" }, tp);
    const passTurn = () => act({ t: "nudgePass" }, tp);
    const allDone = turnIdx >= ranking.length;
    const isMyLiveTurn = !allDone && turnPlayer && !turnPlayer.isBot && (localMode || myId === turnPlayer.id) && !game.pendingCatch;
    const nudgeOpportunities = isMyLiveTurn ? findNudgeOpportunities(game, turnPlayer.id) : {};
    const finalize = () => actChair({ t: "finalize" });
    const me = game.players.find((p) => p.id === myId);
    const myLevel = turnPlayer ? nudgeLevel(turnPlayer) : 1;
    const myCost = O.nudgeCost(game, myLevel);
    return /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h3", null, "Results — Round ", game.round), !allDone && turnPlayer && !turnPlayer.isBot && (localMode || myId === turnPlayer.id) && !game.pendingCatch && /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", marginBottom: 10 } }, /* @__PURE__ */ React.createElement("button", { className: "btn lg outline", onClick: passTurn }, "Pass (done for the round)"), game.states.some((s) => s.plays[turnPlayer.id]) && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("button", { className: "btn gold", onClick: () => {
      var _a2;
      return (_a2 = document.getElementById("nudge-phase")) == null ? void 0 : _a2.scrollIntoView({ behavior: "smooth", block: "start" });
    } }, "Nudge a play ↓")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 11, opacity: 0.65, marginTop: 4 } }, "Or scroll down to the Token Nudge Phase section to actually nudge a State.")), allDone && isHost && /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", marginBottom: 10 } }, /* @__PURE__ */ React.createElement("button", { className: "btn lg gold", onClick: finalize }, "✓ Finalize Round & Continue")), /* @__PURE__ */ React.createElement(ZoneLegend, null), game.states.map((s) => {
      var _a2, _b2;
      const res = resolutions.find((r) => r.stateId === s.id);
      const orderedIssues = s.issues.map((it, idx) => ({ it, idx, ir: res.issueResults[idx] })).sort((a, b) => (b.ir.weight || 0) - (a.ir.weight || 0));
      const winnerPlayer = res.overallWinnerId ? game.players.find((p) => p.id === res.overallWinnerId) : null;
      return /* @__PURE__ */ React.createElement("div", { key: s.id }, /* @__PURE__ */ React.createElement(RegionSpace, { game, region: s.region }, nudgeOpportunities[s.id] && /* @__PURE__ */ React.createElement("div", { style: { background: "#fff3cf", border: "2px solid var(--gold)", borderRadius: 4, padding: "6px 9px", marginBottom: 8 } }, /* @__PURE__ */ React.createElement("b", null, "💡 Nudgeable —"), " a ±1 here could flip an issue you're currently losing into a win:", /* @__PURE__ */ React.createElement("div", { className: "row", style: { marginTop: 4, gap: 6 } }, nudgeOpportunities[s.id].map((o, i) => /* @__PURE__ */ React.createElement("button", { key: i, className: "btn sm gold", onClick: () => {
        setStateSel(s.id);
        setIssueIdx(o.issueIdx);
        setDir(o.dir);
      } }, ISSUES[s.issues[o.issueIdx].issue], " (", o.dir > 0 ? "+1" : "-1", ")")))), /* @__PURE__ */ React.createElement(StateIssueList, { state: s, carryover: (_a2 = game.carryover) == null ? void 0 : _a2[s.region], event: game.event }), (s.fraudIncidents || []).length > 0 && /* @__PURE__ */ React.createElement("div", { style: { background: "#f6d9d5", border: "2px solid #a6362c", borderRadius: 4, padding: 8, margin: "6px 0" } }, s.fraudIncidents.map((fi, i) => /* @__PURE__ */ React.createElement("div", { key: i, style: { fontSize: 12, color: "#a6362c", fontWeight: 700 } }, "🚨 FRAUD CAUGHT: ", fi.playerName, " was caught at Nudge Level ", fi.meterAtCatch, " and withdrew from ", s.region, ", forfeiting ", fi.lostVotes, "v they would have won here.")))), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12 } }, orderedIssues.map(({ it, idx, ir }) => {
        if (ir.skipped) return /* @__PURE__ */ React.createElement("div", { key: idx, style: { marginBottom: 8 } }, "Issue ", idx + 1, ": struck from record.");
        const parts = [`${ir.printedWeight}v base`];
        if (ir.eventBonus) parts.push(`+${ir.eventBonus}v event`);
        if (ir.carry) parts.push(`+${ir.carry}v carryover`);
        return /* @__PURE__ */ React.createElement("div", { key: idx, style: { marginBottom: 8 } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("b", null, ISSUES[it.issue]), " (", /* @__PURE__ */ React.createElement("span", { style: { color: zoneColor[ir.mode], fontWeight: 700 } }, zoneIcon[ir.mode], " ", zoneLabel[ir.mode]), ") — ", /* @__PURE__ */ React.createElement("span", { className: "mono", style: { fontSize: 15, fontWeight: 700 } }, ir.weight > 0 ? `+${ir.weight}v` : "0v")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, opacity: 0.7 } }, parts.join(" "), ir.winnerId ? ` = ${ir.printedWeight + ir.eventBonus + ir.carry}v` : ""), ir.contributions.length === 0 && /* @__PURE__ */ React.createElement("div", { style: { opacity: 0.7 } }, "No one played this issue here."), ir.contributions.map((c) => {
          const isWinner = c.playerId === ir.winnerId;
          return /* @__PURE__ */ React.createElement("div", { key: c.playerId, style: { paddingLeft: 10 } }, isWinner ? "🏆 " : "· ", /* @__PURE__ */ React.createElement("b", null, c.playerName), " ", /* @__PURE__ */ React.createElement(ColorBadge, { color: c.tieColor }), " played stance ", c.stance, c.cardColor !== c.tieColor && /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.6, fontSize: 10 } }, " (card: ", c.cardColor, ")"));
        }), ir.minorityBonus > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--gold2)", paddingLeft: 10 } }, "★ +", ir.minorityBonus, "v minority catch-up bonus, awarded after the win"), ir.rallyBonus > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--gold2)", paddingLeft: 10 } }, "+", ir.rallyBonus, "v Rally the Base bonus"), /* @__PURE__ */ React.createElement(TiebreakNote, { tb: ir.tiebreak }));
      }), /* @__PURE__ */ React.createElement("div", { className: "divider" }), winnerPlayer ? /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("b", null, "State winner: ", winnerPlayer.name), " ", /* @__PURE__ */ React.createElement(ColorBadge, { color: winnerPlayer.coalition }), " (+1 token, regional credit for ", s.region, ")") : /* @__PURE__ */ React.createElement("div", null, "State unclaimed (deadlock) — its regional credit rolls into next round's State here."), /* @__PURE__ */ React.createElement(StateTiebreakNote, { tb: res.stateTiebreak, game }), res.memberTiebreak && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--navy)", marginTop: 4 } }, "⚖ Tiebreaker (candidate, step 3 — Card Color", res.memberTiebreak.type === "personalVotes" ? " → personal votes" : "", "): ", res.memberTiebreak.tied.map((pid, i) => {
        var _a3;
        return /* @__PURE__ */ React.createElement(React.Fragment, { key: pid }, i > 0 && " vs ", /* @__PURE__ */ React.createElement("b", null, (_a3 = game.players.find((p) => p.id === pid)) == null ? void 0 : _a3.name));
      }), " tied within the winning coalition — ", res.memberTiebreak.type === "personalVotes" ? "still tied by card color, so decided by cumulative personal votes" : "decided by the card color each played", ", ", /* @__PURE__ */ React.createElement("b", null, (_b2 = game.players.find((p) => p.id === res.memberTiebreak.resolvedBy)) == null ? void 0 : _b2.name), " leads the ticket.")));
    }), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("h3", { id: "nudge-phase", style: { scrollMarginTop: 72 } }, "Token Nudge Phase"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Now that everything's revealed, pay your current Nudge Level to try shifting your own played stances — then roll a die. Safe: your Level rises by 1. Caught: double down (Level rises, roll again, same State) or withdraw (forfeit that whole State, Nudge Level resets to 1, done nudging this Round). Nudge Level carries across Rounds — it only resets when you're caught and withdraw. A roll of 6 is always safe. Order (highest votes first): ", ranking.map((p) => p.name).join(" → ")), !allDone ? /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("b", null, turnPlayer.name, "'s"), " turn (", turnPlayer.tokens, " tokens, current Nudge Level ", nudgeLevel(turnPlayer), " — caught on a roll of ", Math.min(nudgeLevel(turnPlayer), 5), " or below).", turnPlayer.isBot && " (CPU thinking…)"), !turnPlayer.isBot && (localMode || myId === turnPlayer.id) ? /* @__PURE__ */ React.createElement("div", null, game.pendingCatch && game.pendingCatch.playerId === turnPlayer.id ? /* @__PURE__ */ React.createElement("div", { style: { background: "#f6d9d5", border: "3px solid #a6362c", borderRadius: 6, padding: 12 } }, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 20, fontWeight: 700, color: "#a6362c", margin: 0 } }, "🚨 CAUGHT!"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, margin: "4px 0 10px" } }, "Nudging ", /* @__PURE__ */ React.createElement("b", null, ISSUES[(_c = (_b = game.states.find((s) => s.id === game.pendingCatch.stateId)) == null ? void 0 : _b.issues[game.pendingCatch.issueIdx]) == null ? void 0 : _c.issue]), " at ", /* @__PURE__ */ React.createElement("b", null, (_d = game.states.find((s) => s.id === game.pendingCatch.stateId)) == null ? void 0 : _d.region), ". What now?"), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("button", { className: "btn lg", disabled: turnPlayer.tokens < O.nudgeCost(game, game.pendingCatch.level + 1), onClick: doubleDown }, "Double Down — pay ", O.nudgeCost(game, game.pendingCatch.level + 1), ", roll again"), /* @__PURE__ */ React.createElement("button", { className: "btn lg outline", onClick: withdraw }, "Withdraw — forfeit this State, done for the Round"))) : (lastRoll == null ? void 0 : lastRoll.withdrawn) ? /* @__PURE__ */ React.createElement("div", { style: { background: "#f6d9d5", border: "3px solid #a6362c", borderRadius: 6, padding: 12 } }, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 20, fontWeight: 700, color: "#a6362c", margin: 0 } }, "🚨 WITHDRAWN"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, margin: "4px 0 10px" } }, "You pulled out of ", /* @__PURE__ */ React.createElement("b", null, lastRoll.region), " after getting caught — forfeiting ", /* @__PURE__ */ React.createElement("b", null, lastRoll.lostVotes, "v"), " you would have won there. Done nudging this Round."), /* @__PURE__ */ React.createElement("button", { className: "btn lg gold", onClick: continueAfterWithdraw }, "Continue")) : /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 180 }, value: stateSel, onChange: (e) => setStateSel(e.target.value) }, game.states.filter((s) => s.plays[turnPlayer.id]).map((s) => /* @__PURE__ */ React.createElement("option", { key: s.id, value: s.id }, s.region))), /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 260 }, value: issueIdx, onChange: (e) => setIssueIdx(Number(e.target.value)) }, (() => {
      const st = game.states.find((s) => s.id === stateSel);
      if (!st) return null;
      return st.issues.map((it, idx) => /* @__PURE__ */ React.createElement("option", { key: idx, value: idx }, ISSUES[it.issue], " (stance ", it.stance, ")"));
    })()), /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 90 }, value: dir, onChange: (e) => setDir(Number(e.target.value)) }, /* @__PURE__ */ React.createElement("option", { value: 1 }, "+1"), /* @__PURE__ */ React.createElement("option", { value: -1 }, "-1")), /* @__PURE__ */ React.createElement("button", { className: "btn lg", disabled: turnPlayer.tokens < myCost, onClick: spend }, "Nudge — pay ", myCost, ", roll for fraud"), /* @__PURE__ */ React.createElement("button", { className: "btn lg outline", onClick: passTurn }, "Pass (done for the round)")), turnPlayer.tokens < myCost && /* @__PURE__ */ React.createElement("p", { className: "why-not", style: { fontSize: 13, color: "#a6362c", margin: "6px 0 0" } }, whyNot(turnPlayer.tokens, myCost), " Win States to earn tokens."), lastRoll && !lastRoll.caught && /* @__PURE__ */ React.createElement("div", { style: { background: "#e2f0e5", border: "3px solid #2f7d4f", borderRadius: 6, padding: 12, marginTop: 8 } }, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 18, fontWeight: 700, color: "#2f7d4f", margin: 0 } }, "✓ SAFE! (rolled ", lastRoll.roll, " vs. Level ", lastRoll.level, ")"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 14, margin: "6px 0" } }, /* @__PURE__ */ React.createElement("b", null, lastRoll.issueName), " at ", lastRoll.region, ": ", /* @__PURE__ */ React.createElement("span", { className: "mono", style: { fontSize: 17, fontWeight: 700 } }, lastRoll.oldStance), " → ", /* @__PURE__ */ React.createElement("span", { className: "mono", style: { fontSize: 17, fontWeight: 700, color: "#2f7d4f" } }, lastRoll.newStance)), lastRoll.issueWinnerBefore !== lastRoll.issueWinnerAfter ? /* @__PURE__ */ React.createElement("p", { style: { fontSize: 14, fontWeight: 700, color: "#2f7d4f", margin: "0 0 4px" } }, "🎉 Flips the issue winner: ", lastRoll.issueWinnerBefore || "nobody", " → ", lastRoll.issueWinnerAfter || "nobody", "!") : /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.7, margin: "0 0 4px" } }, "No change in who's currently winning this issue."), lastRoll.stateWinnerBefore !== lastRoll.stateWinnerAfter && /* @__PURE__ */ React.createElement("p", { style: { fontSize: 15, fontWeight: 700, color: "var(--ink)", background: "var(--gold)", display: "inline-block", padding: "3px 8px", borderRadius: 4, margin: 0 } }, "🏆 This flips who's currently winning ", lastRoll.region, " entirely: ", lastRoll.stateWinnerBefore || "nobody", " → ", lastRoll.stateWinnerAfter || "nobody", "!")))) : !turnPlayer.isBot ? /* @__PURE__ */ React.createElement("p", { style: { opacity: 0.7 } }, "Waiting on ", turnPlayer.name, "…") : null) : isHost ? /* @__PURE__ */ React.createElement("button", { className: "btn lg gold", onClick: finalize }, "✓ Finalize Round & Continue") : /* @__PURE__ */ React.createElement("p", null, "Waiting for the Chair to finalize…"), me && /* @__PURE__ */ React.createElement(MyRecap, { game, myId }));
  }
  function MyRecap({ game, myId }) {
    const plays = game.states.map((s) => ({ s, play: s.plays[myId] })).filter((x) => x.play);
    if (!plays.length) return null;
    return /* @__PURE__ */ React.createElement("div", { className: "card-panel", style: { background: "#f4ecd8", marginTop: 10 } }, /* @__PURE__ */ React.createElement("h4", { style: { margin: "0 0 6px" } }, "Your Round Recap"), plays.map(({ s, play }) => {
      const card = DECK_MAP[play.cardId];
      return /* @__PURE__ */ React.createElement("div", { key: s.id, style: { fontSize: 12, marginBottom: 4 } }, /* @__PURE__ */ React.createElement("b", null, s.region, ":"), " played a ", card.color, " card (", card.issues.map((it) => `${ISSUES[it.issue]} · ${it.stance}`).join(", "), ")");
    }));
  }
  function StatesOverview({ game, myId }) {
    const me = myId ? game.players.find((p) => p.id === myId) : null;
    return /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 0 } }, "This Round's Five States"), /* @__PURE__ */ React.createElement(ZoneLegend, null), /* @__PURE__ */ React.createElement("div", { className: "row", style: { alignItems: "flex-start" } }, game.states.map((s) => {
      var _a;
      return /* @__PURE__ */ React.createElement("div", { key: s.id, style: { flex: "1 1 260px", minWidth: 260 } }, /* @__PURE__ */ React.createElement(RegionSpace, { game, region: s.region }, /* @__PURE__ */ React.createElement(StateIssueList, { state: s, carryover: (_a = game.carryover) == null ? void 0 : _a[s.region], myColor: me == null ? void 0 : me.coalition, event: game.event })));
    })));
  }
  function RegionControlBar({ game, region, width }) {
    const breakdown = regionBreakdown(game);
    const entries = Object.entries(breakdown[region] || {}).sort((a, b) => b[1].count - a[1].count);
    const total = entries.reduce((sum, e) => sum + e[1].count, 0);
    const colorByRound = {};
    game.regionHistory.filter((h) => h.region === region).forEach((h) => {
      colorByRound[h.round] = h.color;
    });
    const tileW = Math.max(16, Math.floor(((width || 128) - 16) / 5));
    return /* @__PURE__ */ React.createElement("div", { style: { width: width || 128 } }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 3 } }, [1, 2, 3, 4, 5].map((r) => {
      var _a, _b;
      const color = colorByRound[r];
      const reached = r < game.round || r === game.round && game.phase !== "round";
      const discount = color && isMinorityEligible(game, color) ? MINORITY_REGION_DISCOUNT : 0;
      const bonus = color ? bonusForCount(((_b = (_a = breakdown[region]) == null ? void 0 : _a[color]) == null ? void 0 : _b.count) || 0, discount) : 0;
      return /* @__PURE__ */ React.createElement(
        "div",
        {
          key: r,
          title: color ? `Round ${r}: won by ${color}` : reached ? `Round ${r}: unclaimed (deadlock)` : `Round ${r}: not played yet`,
          style: {
            width: tileW,
            height: 30,
            borderRadius: 4,
            border: "2px solid var(--ink)",
            background: color ? `var(--${color})` : reached ? "repeating-linear-gradient(45deg, #d8cdb0, #d8cdb0 3px, #cabf9f 3px, #cabf9f 6px)" : "#f2ead4",
            opacity: reached ? 1 : 0.45,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            fontFamily: "'Anton',sans-serif",
            fontSize: 11,
            outline: bonus > 0 ? "2px solid var(--gold)" : "none",
            outlineOffset: -2
          }
        },
        color ? color[0] : ""
      );
    })), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, marginTop: 3, textAlign: "center" } }, total > 0 ? `${total}/5 States claimed` : "No States claimed here yet"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 9, textAlign: "center", opacity: 0.75 } }, entries.map(([key, v]) => {
      const discount = isMinorityEligible(game, key) ? MINORITY_REGION_DISCOUNT : 0;
      const bonus = bonusForCount(v.count, discount);
      if (bonus <= 0) return null;
      return /* @__PURE__ */ React.createElement("span", { key }, key, " +", bonus, "v", discount > 0 ? "★" : "", " ");
    })));
  }
  function RegionMap({ game }) {
    return /* @__PURE__ */ React.createElement("div", { className: "row", style: { gap: 8, flexWrap: "wrap" } }, REGIONS.map((r) => /* @__PURE__ */ React.createElement("div", { key: r }, /* @__PURE__ */ React.createElement(RegionControlBar, { game, region: r }), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, marginTop: -6, textAlign: "center", opacity: 0.7 } }, r))));
  }
  const GARDEN_BEDS = [
    { x: 8, y: 64, w: 136, h: 96 },
    { x: 152, y: 64, w: 136, h: 96 },
    { x: 296, y: 64, w: 136, h: 96 },
    { x: 8, y: 178, w: 208, h: 96 },
    { x: 224, y: 178, w: 208, h: 96 }
  ];
  function Sprout({ cx, cy }) {
    return /* @__PURE__ */ React.createElement("g", { transform: `translate(${cx},${cy})` }, /* @__PURE__ */ React.createElement("line", { x1: 0, y1: 4, x2: 0, y2: -2.5, stroke: "#fff", strokeWidth: 1.6, strokeLinecap: "round" }), /* @__PURE__ */ React.createElement("ellipse", { cx: -2.6, cy: -2.5, rx: 2.8, ry: 1.6, fill: "#fff", transform: "rotate(-35 -2.6 -2.5)", opacity: 0.92 }), /* @__PURE__ */ React.createElement("ellipse", { cx: 2.6, cy: -2.5, rx: 2.8, ry: 1.6, fill: "#fff", transform: "rotate(35 2.6 -2.5)", opacity: 0.92 }));
  }
  function GardenMap({ game }) {
    const breakdown = regionBreakdown(game);
    return /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 440 290", style: { width: "100%", maxWidth: 480, display: "block", margin: "0 auto" } }, /* @__PURE__ */ React.createElement("defs", null, /* @__PURE__ */ React.createElement("pattern", { id: "tilled", width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, /* @__PURE__ */ React.createElement("rect", { width: 7, height: 7, fill: "#cabf9f" }), /* @__PURE__ */ React.createElement("line", { x1: 0, y1: 0, x2: 0, y2: 7, stroke: "#b3a582", strokeWidth: 2 })), /* @__PURE__ */ React.createElement("pattern", { id: "soilSpecks", width: 14, height: 14, patternUnits: "userSpaceOnUse" }, /* @__PURE__ */ React.createElement("rect", { width: 14, height: 14, fill: "#e8dcc0" }), /* @__PURE__ */ React.createElement("circle", { cx: 3, cy: 4, r: 0.8, fill: "#c2b28c" }), /* @__PURE__ */ React.createElement("circle", { cx: 10, cy: 2, r: 0.6, fill: "#c2b28c" }), /* @__PURE__ */ React.createElement("circle", { cx: 7, cy: 9, r: 0.9, fill: "#c2b28c" }), /* @__PURE__ */ React.createElement("circle", { cx: 12, cy: 11, r: 0.6, fill: "#c2b28c" }))), /* @__PURE__ */ React.createElement("rect", { x: 0, y: 0, width: 440, height: 290, rx: 12, fill: "#bcd9ee" }), /* @__PURE__ */ React.createElement("circle", { cx: 402, cy: 26, r: 14, fill: "var(--gold)", stroke: "#a97e1f", strokeWidth: 1.5 }), [...Array(8)].map((_, i) => {
      const a = i / 8 * Math.PI * 2;
      return /* @__PURE__ */ React.createElement("line", { key: i, x1: 402 + Math.cos(a) * 17, y1: 26 + Math.sin(a) * 17, x2: 402 + Math.cos(a) * 22, y2: 26 + Math.sin(a) * 22, stroke: "var(--gold)", strokeWidth: 2, strokeLinecap: "round" });
    }), /* @__PURE__ */ React.createElement("path", { d: "M0,58 Q220,36 440,58 L440,290 L0,290 Z", fill: "#a7c98a" }), [...Array(23)].map((_, i) => /* @__PURE__ */ React.createElement("g", { key: i }, /* @__PURE__ */ React.createElement("rect", { x: 4 + i * 19, y: 38, width: 9, height: 18, fill: "#f4ecd8", stroke: "var(--ink)", strokeWidth: 1 }), /* @__PURE__ */ React.createElement("path", { d: `M${4 + i * 19},38 L${8.5 + i * 19},32 L${13 + i * 19},38 Z`, fill: "#f4ecd8", stroke: "var(--ink)", strokeWidth: 1 }))), /* @__PURE__ */ React.createElement("text", { x: 220, y: 16, textAnchor: "middle", fontFamily: "Anton, sans-serif", fontSize: 14, fill: "var(--ink)", opacity: 0.75 }, "🧅 THE ONION PATCH"), REGIONS.map((region, i) => {
      const bed = GARDEN_BEDS[i];
      const colorByRound = {};
      game.regionHistory.filter((h) => h.region === region).forEach((h) => {
        colorByRound[h.round] = h.color;
      });
      const cellSize = 20, gap = 5;
      const cellsW = cellSize * 5 + gap * 4;
      const startX = bed.x + (bed.w - cellsW) / 2;
      const cellY = bed.y + bed.h - cellSize - 12;
      const targetState = game.states.find((s) => s.region === region);
      const jumpToState = () => {
        if (!targetState) return;
        window.dispatchEvent(new CustomEvent("onion-focus-state", { detail: targetState.id }));
        setTimeout(() => {
          var _a;
          return (_a = document.getElementById(`state-${targetState.id}`)) == null ? void 0 : _a.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 30);
      };
      const bonusEntries = Object.entries(breakdown[region] || {}).map(([c, d]) => {
        const disc = isMinorityEligible(game, c) ? MINORITY_REGION_DISCOUNT : 0;
        return [c, bonusForCount(d.count, disc)];
      }).filter(([, b]) => b > 0);
      return /* @__PURE__ */ React.createElement("g", { key: region, onClick: jumpToState, style: { cursor: targetState ? "pointer" : "default" } }, /* @__PURE__ */ React.createElement("title", null, targetState ? `Jump to ${region}` : region), /* @__PURE__ */ React.createElement("rect", { x: bed.x, y: bed.y, width: bed.w, height: bed.h, rx: 8, fill: "#6b4d2a", stroke: "var(--ink)", strokeWidth: 3 }), /* @__PURE__ */ React.createElement("line", { x1: bed.x + 5, y1: bed.y + bed.h * 0.32, x2: bed.x + bed.w - 5, y2: bed.y + bed.h * 0.32, stroke: "#523a1f", strokeWidth: 1.2, opacity: 0.6 }), /* @__PURE__ */ React.createElement("line", { x1: bed.x + 5, y1: bed.y + bed.h * 0.68, x2: bed.x + bed.w - 5, y2: bed.y + bed.h * 0.68, stroke: "#523a1f", strokeWidth: 1.2, opacity: 0.6 }), /* @__PURE__ */ React.createElement("rect", { x: bed.x + 4, y: bed.y + 4, width: bed.w - 8, height: bed.h - 8, rx: 5, fill: "url(#soilSpecks)" }), /* @__PURE__ */ React.createElement("text", { x: bed.x + bed.w / 2, y: bed.y + 17, textAnchor: "middle", fontFamily: "Anton, sans-serif", fontSize: 9.5, fill: "var(--ink)" }, region.toUpperCase()), bonusEntries.length > 0 && /* @__PURE__ */ React.createElement("g", null, /* @__PURE__ */ React.createElement("rect", { x: bed.x + bed.w / 2 - (bonusEntries.map(([c, b]) => `${c} +${b}v`).join("  ").length * 2.6 + 6), y: bed.y + 23, width: bonusEntries.map(([c, b]) => `${c} +${b}v`).join("  ").length * 5.2 + 12, height: 12, rx: 6, fill: "var(--gold)", stroke: "var(--ink)", strokeWidth: 1 }), /* @__PURE__ */ React.createElement("text", { x: bed.x + bed.w / 2, y: bed.y + 32, textAnchor: "middle", fontFamily: "'JetBrains Mono', monospace", fontSize: 8, fontWeight: "bold", fill: "var(--ink)" }, "🏆 ", bonusEntries.map(([c, b]) => `${c} +${b}v`).join("  "))), [1, 2, 3, 4, 5].map((r, ci) => {
        var _a, _b;
        const color = colorByRound[r];
        const reached = r < game.round || r === game.round && game.phase !== "round";
        const discount = color && isMinorityEligible(game, color) ? MINORITY_REGION_DISCOUNT : 0;
        const bonus = color ? bonusForCount(((_b = (_a = breakdown[region]) == null ? void 0 : _a[color]) == null ? void 0 : _b.count) || 0, discount) : 0;
        const cx = startX + ci * (cellSize + gap);
        return /* @__PURE__ */ React.createElement("g", { key: r }, /* @__PURE__ */ React.createElement(
          "rect",
          {
            x: cx,
            y: cellY,
            width: cellSize,
            height: cellSize,
            rx: 4,
            fill: color ? `var(--${color})` : reached ? "url(#tilled)" : "#f2ead4",
            stroke: bonus > 0 ? "var(--gold)" : "var(--ink)",
            strokeWidth: bonus > 0 ? 2.5 : 1.5,
            opacity: reached ? 1 : 0.55
          },
          /* @__PURE__ */ React.createElement("title", null, color ? `Round ${r}: won by ${color}` : reached ? `Round ${r}: unclaimed (deadlock)` : `Round ${r}: not played yet`)
        ), color && /* @__PURE__ */ React.createElement(Sprout, { cx: cx + cellSize / 2, cy: cellY + cellSize / 2 + 2 }));
      }));
    }));
  }
  function StandingsPanel({ game }) {
    const ranking = [...game.players].sort((a, b) => b.personalVotes - a.personalVotes);
    const breakdown = regionBreakdown(game);
    const coalitionKeys = Object.keys(game.coalitions || {}).filter((c) => {
      var _a;
      return (((_a = game.coalitions[c]) == null ? void 0 : _a.members) || []).length > 0;
    });
    return /* @__PURE__ */ React.createElement("div", { className: "card-panel", style: { background: "#f4ecd8" } }, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 0 } }, "Standings"), /* @__PURE__ */ React.createElement("div", { className: "row", style: { alignItems: "flex-start", gap: 24 } }, /* @__PURE__ */ React.createElement("div", { style: { flex: "1 1 220px" } }, /* @__PURE__ */ React.createElement("h4", { style: { margin: "4px 0" } }, "Candidates"), ranking.map((p, i) => /* @__PURE__ */ React.createElement("div", { key: p.id, className: "row", style: { marginBottom: 4, gap: 6 } }, /* @__PURE__ */ React.createElement("span", { className: "mono", style: { width: 18 } }, i + 1, "."), /* @__PURE__ */ React.createElement(Pin, { color: p.coalition }, (p.coalition || "?")[0]), /* @__PURE__ */ React.createElement("b", null, p.name), /* @__PURE__ */ React.createElement("span", { className: "mono" }, p.personalVotes, "v"), /* @__PURE__ */ React.createElement("span", { className: "mono", style: { opacity: 0.7 } }, "🪙", p.tokens)))), coalitionKeys.length > 0 && /* @__PURE__ */ React.createElement("div", { style: { flex: "1 1 180px" } }, /* @__PURE__ */ React.createElement("h4", { style: { margin: "4px 0" } }, "Coalitions"), coalitionKeys.sort((a, b) => (game.coalitions[b].total || 0) - (game.coalitions[a].total || 0)).map((c) => /* @__PURE__ */ React.createElement("div", { key: c, className: "row", style: { marginBottom: 4 } }, /* @__PURE__ */ React.createElement(ColorBadge, { color: c }), " ", /* @__PURE__ */ React.createElement("span", { className: "mono" }, game.coalitions[c].total || 0, "v"), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, opacity: 0.7 } }, "(", game.coalitions[c].members.length, " member", game.coalitions[c].members.length === 1 ? "" : "s", ")"), isMinorityEligible(game, c) && /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, opacity: 0.75 } }, "★ minority catch-up")))), /* @__PURE__ */ React.createElement("div", { style: { flex: "2 1 320px" } }, /* @__PURE__ */ React.createElement("h4", { style: { margin: "4px 0" } }, "Regional Control"), /* @__PURE__ */ React.createElement(GardenMap, { game }))));
  }
  function ConsolidationScreen({ game, isHost, actChair }) {
    const label = "Consolidation Checkpoint (after Round 1)";
    const alreadyRun = game.consolidation1Done;
    const lc = game.lastConsolidation;
    const proceed = () => actChair({ t: "proceed" });
    const runStandard = () => actChair({ t: "consolidate" });
    return /* @__PURE__ */ React.createElement("div", { className: "wrap round" }, /* @__PURE__ */ React.createElement("div", { className: "standings-slot" }, /* @__PURE__ */ React.createElement(StandingsPanel, { game })), /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h2", null, "Consolidation Checkpoint"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Whoever's in last place after Round 1 rolls up into whoever's directly above them — never straight to the leader — forfeiting every State they've banked under their own color. Everyone not involved gets a consolation token. This is the only merge all game — Rounds 2 through 5 play out with whatever coalitions exist after this."), !alreadyRun && (isHost ? /* @__PURE__ */ React.createElement("button", { className: "btn gold", onClick: runStandard }, "Run Consolidation") : /* @__PURE__ */ React.createElement("p", null, "Waiting for the Chair to run Consolidation…")), alreadyRun && lc && (lc.skipped ? /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13 } }, "Only one faction remains — nothing left to consolidate.") : /* @__PURE__ */ React.createElement("div", { className: "card-panel", style: { background: "#f4ecd8" } }, /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, margin: 0 } }, lc.peerMerge ? "Bottom two, tied with each other: " : "", /* @__PURE__ */ React.createElement(ColorBadge, { color: lc.losingColor }), " (", lc.losingMemberNames, ") rolls up into ", /* @__PURE__ */ React.createElement(ColorBadge, { color: lc.receivingColor }), " (", lc.receivingMemberNames, ") — forfeits ", /* @__PURE__ */ React.createElement("b", null, lc.forfeitedStates), " banked State win", lc.forfeitedStates === 1 ? "" : "s", ". Everyone else gains ", /* @__PURE__ */ React.createElement("b", null, "1 token"), "."))), /* @__PURE__ */ React.createElement("div", { className: "divider" }), alreadyRun ? isHost ? /* @__PURE__ */ React.createElement("button", { className: "btn gold", onClick: proceed }, "Continue to Round 2") : /* @__PURE__ */ React.createElement("p", null, "Waiting for the Chair to continue…") : null));
  }
  function RegionRewardTable({ game }) {
    const breakdown = regionBreakdown(game);
    return /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 0 } }, "Regional Control Bonuses"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 12, opacity: 0.75 } }, "3 States in a region = +4 votes · 4 States = +10 votes · 5 States = +20 votes."), /* @__PURE__ */ React.createElement(RegionMap, { game }), /* @__PURE__ */ React.createElement("div", { className: "divider" }), REGIONS.map((r) => {
      const entries = Object.entries(breakdown[r] || {}).sort((a, b) => b[1].count - a[1].count);
      return /* @__PURE__ */ React.createElement("div", { key: r, style: { marginBottom: 6, fontSize: 13 } }, /* @__PURE__ */ React.createElement("b", null, r, ":"), " ", entries.length === 0 ? /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.6 } }, "unclaimed") : entries.map(([key, v], i) => {
        const discount = isMinorityEligible(game, key) ? MINORITY_REGION_DISCOUNT : 0;
        const bonus = bonusForCount(v.count, discount);
        return /* @__PURE__ */ React.createElement("span", { key }, i > 0 && ", ", /* @__PURE__ */ React.createElement(ColorBadge, { color: key }), " ", v.count, " state", v.count === 1 ? "" : "s", discount > 0 ? " ★" : "", bonus > 0 ? /* @__PURE__ */ React.createElement("b", null, " (+", bonus, "v)") : "");
      }));
    }));
  }
  function EndScreen({ game, children }) {
    var _a;
    const r = game.results;
    if (!r) return null;
    return /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h2", null, "Election Called"), r.soloWinner ? /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement(ColorBadge, { color: r.winnerColor }), " ", /* @__PURE__ */ React.createElement("b", null, (_a = r.cabinet[0]) == null ? void 0 : _a.name), " wins as an independent — never merged with anyone all game. 🏆") : /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: `var(--${r.winnerColor})`, color: "#fff" } }, PARTY_NAMES[r.winnerColor]), " forms the government."), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("h3", { style: { fontSize: 16 } }, game.noMerge ? "Final Standings" : "Coalition Standings"), r.coalitionBoard.map(([c, data]) => {
      var _a2;
      return /* @__PURE__ */ React.createElement("div", { key: c, style: { marginBottom: 8 } }, /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: `var(--${c})`, color: "#fff" } }, c), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, opacity: 0.7 } }, "(", data.members.length, " member", data.members.length === 1 ? "" : "s", ")"), isMinorityEligible(game, c) && /* @__PURE__ */ React.createElement("span", { className: "badge", style: { background: "var(--gold)", color: "var(--ink)" } }, "minority catch-up"), /* @__PURE__ */ React.createElement("span", { className: "mono" }, data.total || 0, "v personal + ", data.finalTotal - (data.total || 0), "v region = ", data.finalTotal, "v")), (((_a2 = game.regionBonusDetail) == null ? void 0 : _a2[c]) || []).length > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, opacity: 0.75, paddingLeft: 4 } }, "region bonus from: ", game.regionBonusDetail[c].map((d) => `${d.region} (${d.count} states, +${d.bonus}v)`).join(", ")));
    }), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("h3", { style: { fontSize: 16 } }, "Cabinet"), r.cabinet.map((m) => /* @__PURE__ */ React.createElement("div", { key: m.id, className: "row", style: { marginBottom: 6 } }, /* @__PURE__ */ React.createElement(Pin, { color: m.coalition }, "★"), " ", /* @__PURE__ */ React.createElement("b", null, m.role, ":"), " ", m.name, " — ", m.personalVotes, " personal votes (includes +", m.leftoverTokens || 0, "v from leftover tokens)"))), children, /* @__PURE__ */ React.createElement(RegionRewardTable, { game }));
  }
  const SHELF_CSS = `
:root { --paper: #ece3cd; --ink: #241f1a; --navy: #1e3a5f; --gold: #b8892b; --gold2:#8f6a1f; }
html, body { margin: 0; background: #ece3cd; -webkit-text-size-adjust: 100%; }
.soo { min-height: 100vh; min-height: 100dvh; }
.soo .hidden { display: none !important; }
.soo .wrap .wrap { padding: 0; margin-bottom: 16px; }
.soo .hand-card[data-sid] .card-window { padding-bottom: 26px; }
.soo .cp-switch { display: none; }
@media (max-width: 820px), (max-height: 500px) {
  .soo .cardplay-columns { flex-direction: column; }
  .soo .cardplay-states, .soo .cardplay-hand { max-height: none; overflow-y: visible; width: 100%; padding-right: 0; }
  .soo .phone-off { display: none !important; }
  .soo .cp-switch { display: flex; position: sticky; top: 62px; z-index: 40; margin: 0 -4px 12px; border: 2px solid var(--ink); border-radius: 4px; overflow: hidden; box-shadow: 0 3px 0 rgba(36,31,26,.15); }
  .soo .cp-switch button { flex: 1; min-height: 46px; border: 0; background: #fff; color: var(--navy); font-family: 'Anton', sans-serif; text-transform: uppercase; letter-spacing: .03em; font-size: 14px; cursor: pointer; padding: 4px; }
  .soo .cp-switch button + button { border-left: 2px solid var(--ink); }
  .soo .cp-switch button[aria-selected="true"] { background: var(--gold); color: var(--ink); }
}
@media (max-width: 700px), (max-height: 500px) {
  .soo .round { display: flex; flex-direction: column; }
  .soo .round > .standings-slot { order: 5; }
  .soo .round > .states-slot { order: 4; }
}
.masthead .shelf-back { position: absolute; left: 12px; top: 12px; color: var(--paper); font-family: 'Plex Serif', Georgia, serif; font-size: 14px; text-decoration: none; border: 1.5px solid rgba(236,227,205,.6); border-radius: 3px; padding: 8px 10px; min-height: 40px; display: inline-flex; align-items: center; }
.masthead .mh-tools { position: absolute; right: 12px; top: 12px; }
@media (max-width: 420px) { .masthead .mh-tools .btn { font-size: 11px; padding: 6px 8px; } .masthead .shelf-back { font-size: 13px; padding: 6px 8px; } }
.masthead .mh-onion { display: block; margin: 0 auto 6px; }
.masthead.compact { padding: 8px 12px 9px; border-bottom-width: 4px; display: flex; align-items: center; gap: 10px; text-align: left; }
.masthead.compact h1 { font-size: 22px; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.masthead.compact .sub { display: none; }
.masthead.compact .shelf-back { position: static; padding: 6px 9px; font-size: 13px; }
.masthead.compact .round-pill { font-family: 'JetBrains Mono', monospace; font-size: 12px; background: var(--gold); color: var(--ink); border: 1.5px solid var(--ink); border-radius: 999px; padding: 3px 9px; white-space: nowrap; }
/* the status bar: what to do next, and every bot move as a short beat */
.soo-bar { position: sticky; top: 0; z-index: 60; display: flex; align-items: center; gap: 8px; background: #fbf6e9; border-bottom: 2px solid var(--ink); box-shadow: 0 3px 0 rgba(36,31,26,.12); padding: 6px 8px; height: 62px; box-sizing: border-box; }
.soo-bar .tbtn.pause { font-size: 24px; font-family: system-ui, sans-serif; }
.soo-bar .tbtn { flex: none; min-width: 44px; min-height: 44px; border: 2px solid var(--ink); border-radius: 4px; background: #fff; font-size: 18px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; color: var(--ink); padding: 0 8px; font-family: 'Anton', sans-serif; letter-spacing: .03em; }
.soo-bar .tbtn.txt { font-size: 13px; text-transform: uppercase; }
.soo-bar .msg { flex: 1; min-width: 0; font-size: 15px; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
@media (max-width: 420px) { .soo-bar .msg { font-size: 14px; } }
.soo-bar .msg.beat { font-weight: 700; color: var(--navy); }
.soo-bar .msg.beat::before { content: ''; display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: var(--gold); margin-right: 7px; vertical-align: 1px; animation: sooPulse .9s ease-in-out infinite; }
.soo-bar .msg.think { font-style: italic; color: var(--gold2); }
.soo-bar .msg.note { color: #a6362c; font-weight: 700; }
.soo-bar .go-act { flex: none; }
@keyframes sooPulse { 50% { opacity: .25; transform: scale(.7); } }
@keyframes sooHot { 0% { box-shadow: 0 0 0 0 rgba(184,137,43,.9); } 100% { box-shadow: 0 0 0 14px rgba(184,137,43,0); } }
.soo .hand-card.hot { outline: 4px solid var(--gold) !important; outline-offset: 3px; animation: sooHot 1s ease-out 2; }
.soo .die { display: inline-block; width: 26px; height: 26px; line-height: 24px; text-align: center; border: 2px solid var(--ink); border-radius: 6px; background: #fff; font-family: 'Anton', sans-serif; margin-right: 6px; animation: sooRoll .5s linear infinite; }
@keyframes sooRoll { 25% { transform: rotate(90deg); } 50% { transform: rotate(180deg); } 75% { transform: rotate(270deg); } 100% { transform: rotate(360deg); } }
/* start screen */
.soo .mode-tabs { display: flex; gap: 0; border: 2px solid var(--ink); border-radius: 4px; overflow: hidden; margin: 6px 0 12px; }
.soo .mode-tabs button { flex: 1; min-height: 46px; border: 0; border-right: 2px solid var(--ink); background: #fff; font-family: 'Anton', sans-serif; letter-spacing: .03em; text-transform: uppercase; font-size: 14px; cursor: pointer; color: var(--navy); padding: 4px 6px; }
.soo .mode-tabs button:last-child { border-right: 0; }
.soo .mode-tabs button[aria-selected="true"] { background: var(--navy); color: #fff; }
.soo .seg { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
.soo .opp { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 10px; }
.soo .opp span { display: inline-flex; align-items: center; gap: 6px; background: #fff; border: 1.5px solid var(--ink); border-radius: 999px; padding: 4px 10px 4px 4px; font-size: 14px; }
.soo .netnote { font-size: 13px; opacity: .75; margin: 8px 0 0; }
.soo .linkish { background: none; border: 0; color: var(--navy); text-decoration: underline; font: inherit; font-size: 14px; cursor: pointer; padding: 10px 0; min-height: 44px; }
.soo .seat-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.soo .seat-row > span:first-child { width: 56px; font-size: 14px; }
/* kit pieces (save.js Continue card, lobby.js open games) drawn in the newspaper style */
.gs-cont { background: #fbf6e9 !important; border: 2px solid #241f1a !important; border-radius: 4px !important; box-shadow: 4px 4px 0 rgba(36,31,26,0.15); color: #241f1a; }
.gs-cont .gs-h, .ol-head b { font-family: 'Anton', sans-serif; letter-spacing: .03em; opacity: 1 !important; }
.ol { border-top: 2px dashed rgba(36,31,26,.35) !important; }
.ol-row { background: #fff !important; border: 1.5px solid #241f1a !important; border-radius: 4px !important; }
.btn.small { padding: 6px 12px; font-size: 13px; min-height: 40px; }
.btn.go { background: var(--gold); color: var(--ink); }
.btn.ghost { background: transparent; color: var(--navy); }
.gs-sheet { background: #fbf6e9 !important; color: #241f1a !important; border: 3px solid #241f1a !important; border-radius: 6px !important; box-shadow: 6px 6px 0 rgba(36,31,26,.35) !important; font-family: 'Plex Serif', Georgia, serif; }
.gs-sheet h2 { font-family: 'Anton', sans-serif; text-transform: uppercase; letter-spacing: .02em; }
.gs-btns .btn { font-family: 'Anton', sans-serif; letter-spacing: .03em; text-transform: uppercase; border: 2px solid #241f1a; border-radius: 3px; cursor: pointer; font-size: 16px; }
.gs-btns .btn.go { background: #b8892b; color: #241f1a; }
.gs-btns .btn.ghost { background: #fff; color: #1e3a5f; }

/* the front page */
.frontpage { background: #f7f0dc; border: 3px solid var(--ink); box-shadow: 5px 5px 0 rgba(36,31,26,.25); padding: 12px 14px 14px; margin-bottom: 16px; background-image: radial-gradient(circle at 15% 10%, rgba(184,137,43,.08), transparent 40%); }
.frontpage .fp-top { display: flex; justify-content: space-between; font-family: 'JetBrains Mono', monospace; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; border-bottom: 1px solid var(--ink); padding-bottom: 4px; }
.frontpage .fp-mast { font-family: 'Anton', sans-serif; font-size: clamp(34px, 10vw, 58px); text-align: center; line-height: 1.05; letter-spacing: .02em; margin: 6px 0 2px; }
.frontpage .fp-rule { border-top: 3px double var(--ink); border-bottom: 3px double var(--ink); text-align: center; font-style: italic; font-size: 13px; padding: 2px 0; }
.frontpage .fp-extra { margin: 10px auto 2px; width: max-content; background: #a6362c; color: #fff; font-family: 'Anton', sans-serif; letter-spacing: .08em; padding: 3px 12px; transform: rotate(-2deg); border: 2px solid var(--ink); font-size: 15px; }
.frontpage .fp-head { font-size: clamp(30px, 8.5vw, 52px); line-height: 1; text-align: center; margin: 8px 0 10px; text-shadow: 2px 2px 0 rgba(36,31,26,.18); }
.frontpage .fp-cols { display: grid; grid-template-columns: 1.4fr 1fr; gap: 14px; border-top: 1px solid var(--ink); padding-top: 10px; }
.frontpage .fp-photo { margin: 0; }
.frontpage .fp-photo svg { width: 100%; display: block; }
.frontpage figcaption { font-size: 13px; font-style: italic; margin-top: 4px; border-bottom: 1px solid rgba(36,31,26,.4); padding-bottom: 4px; }
.frontpage .fp-story { border-left: 1px solid var(--ink); padding-left: 12px; }
.frontpage .fp-sub { font-family: 'Anton', sans-serif; font-size: 20px; line-height: 1.15; margin: 0 0 10px; text-transform: uppercase; }
.frontpage .fp-row { display: flex; align-items: center; gap: 8px; font-size: 15px; padding: 4px 0; border-bottom: 1px dotted rgba(36,31,26,.4); }
.frontpage .fp-n { font-family: 'Anton', sans-serif; width: 16px; }
.frontpage .fp-sw { width: 14px; height: 14px; border: 1.5px solid var(--ink); border-radius: 50%; }
.frontpage .fp-v { margin-left: auto; font-family: 'JetBrains Mono', monospace; font-weight: 700; }
.frontpage .fp-small { font-size: 12px; opacity: .75; margin: 8px 0 0; }
@media (max-width: 640px) { .frontpage .fp-cols { grid-template-columns: 1fr; } .frontpage .fp-story { border-left: 0; padding-left: 0; } }
/* our own sheets (menu, confirm, pass the device) */
.soo-sheet-bg { position: fixed; inset: 0; z-index: 8000; background: rgba(36,31,26,.62); display: grid; place-items: center; padding: 16px; }
.soo-sheet { width: 100%; max-width: 380px; background: #fbf6e9; border: 3px solid var(--ink); border-radius: 6px; box-shadow: 6px 6px 0 rgba(36,31,26,.35); padding: 18px; max-height: 90vh; overflow: auto; }
.soo-sheet h2 { margin: 0 0 8px; font-size: 24px; }
.soo-sheet .stack { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.soo-sheet .stack .btn { width: 100%; min-height: 48px; font-size: 16px; }
.soo-sheet .credit { font-size: 13px; opacity: .7; margin: 12px 0 0; text-align: center; font-style: italic; }
.soo .curtain { text-align: center; padding: 26px 18px; }
.soo .curtain h3 { font-size: 26px; margin: 6px 0; }
.soo .endbtns { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 12px; }
.soo .endbtns .btn { flex: 1 1 160px; min-height: 50px; }
/* touch: every tap target at least 44 px, small print a little bigger */
@media (pointer: coarse) {
  .soo .btn { min-height: 44px; }
  .soo .btn.sm { font-size: 12px !important; padding: 6px 10px !important; }
  .soo select.input, .soo input.input { min-height: 44px; font-size: 16px; }
}
@media (max-height: 500px) { .masthead.compact { padding: 5px 12px 6px; } .masthead.compact h1 { font-size: 18px; } }
@media (max-width: 640px) {
  .soo .wrap { padding: 12px 10px; }
  .soo .card-panel { padding: 13px; }
  .masthead { padding: 16px 12px 18px; }
  .masthead .mh-tools .btn { padding: 6px 8px; }
  .soo .hand-card { font-size: 12.5px; }
  .soo .issue-pill { font-size: 13px; }
  .soo .hand-card.wide .card-window > .row { flex-direction: column; align-items: stretch; }
  .soo .hand-card.wide select.input { width: 100% !important; }
  .soo select.input { max-width: 100%; }
  .soo .log { font-size: 12px; }
}
`;
  const inShelf = () => {
    try {
      return /\/games\//.test(location.pathname);
    } catch (e) {
      return false;
    }
  };
  const store = {
    get(k, d) {
      try {
        const v = localStorage.getItem("soo:" + k);
        return v == null ? d : JSON.parse(v);
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem("soo:" + k, JSON.stringify(v));
      } catch (e) {
      }
    }
  };
  const profile = {
    name() {
      try {
        const p = JSON.parse(localStorage.getItem("arcade:profile") || "null");
        return p && p.name || "";
      } catch (e) {
        return "";
      }
    },
    setName(n) {
      try {
        const p = JSON.parse(localStorage.getItem("arcade:profile") || "null") || {};
        p.name = n;
        localStorage.setItem("arcade:profile", JSON.stringify(p));
      } catch (e) {
      }
    }
  };
  const Net = window.GameNet;
  const Saves = window.GameSave || { saveLocal() {
  }, loadLocal() {
    return null;
  }, clearLocal() {
  }, flush() {
  }, rememberRoom() {
  }, forgetRoom() {
  }, mountContinue() {
    return null;
  }, wantsResume() {
    return false;
  }, pauseSheet() {
    return { close() {
    } };
  }, closePause() {
  }, isPausedOpen() {
    return false;
  } };
  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === "local");
  const isBotId = (id) => /^bot-/.test(String(id));
  Saves.tick = false;
  Saves.whoMoves = (doc) => doc && doc.game ? O.waiting(doc.game).filter((id) => !isBotId(id)) : [];
  let audioUnlocked = false;
  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
    } catch (e) {
    }
    try {
      getAudioCtx();
    } catch (e) {
    }
  }
  if (typeof window !== "undefined") window.addEventListener("pointerdown", unlockAudio, { once: true, capture: true });
  function OnionMark({ size = 46 }) {
    return /* @__PURE__ */ React.createElement("svg", { className: "mh-onion", width: size, height: size, viewBox: "0 0 64 64", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement("path", { d: "M32 6 C30 12 27 15 24 18", stroke: "#9bbf6a", strokeWidth: "3", fill: "none", strokeLinecap: "round" }), /* @__PURE__ */ React.createElement("path", { d: "M32 6 C34 12 38 14 41 16", stroke: "#7da34c", strokeWidth: "3", fill: "none", strokeLinecap: "round" }), /* @__PURE__ */ React.createElement("path", { d: "M32 16 C16 22 10 36 16 47 C21 56 43 56 48 47 C54 36 48 22 32 16 Z", fill: "#c8a2c8", stroke: "#ece3cd", strokeWidth: "2.5" }), /* @__PURE__ */ React.createElement("path", { d: "M32 18 C24 26 22 38 26 52", stroke: "#ece3cd", strokeWidth: "1.6", fill: "none", opacity: ".8" }), /* @__PURE__ */ React.createElement("path", { d: "M32 18 C40 26 42 38 38 52", stroke: "#ece3cd", strokeWidth: "1.6", fill: "none", opacity: ".8" }), /* @__PURE__ */ React.createElement("path", { d: "M32 18 L32 53", stroke: "#ece3cd", strokeWidth: "1.4", opacity: ".6" }), /* @__PURE__ */ React.createElement("path", { d: "M26 54 L24 60 M32 55 L32 61 M38 54 L40 60", stroke: "#ece3cd", strokeWidth: "1.6", strokeLinecap: "round" }));
  }
  const PARTY_HEX = { RED: "#a6362c", BLUE: "#3d7fc4", GREEN: "#47643a", BLACK: "#2a2a2a", YELLOW: "#c9922c" };
  const ORD = ["1st", "2nd", "3rd", "4th", "5th"];
  function Candidate({ color, x, y, s = 1 }) {
    const c = PARTY_HEX[color] || "#8a6aa8";
    return /* @__PURE__ */ React.createElement("g", { transform: `translate(${x},${y}) scale(${s})` }, /* @__PURE__ */ React.createElement("path", { d: "M0 -62 C-4 -74 -12 -80 -20 -82", stroke: "#5f8a3a", strokeWidth: "5", fill: "none", strokeLinecap: "round" }), /* @__PURE__ */ React.createElement("path", { d: "M0 -62 C4 -76 14 -80 22 -78", stroke: "#7da34c", strokeWidth: "5", fill: "none", strokeLinecap: "round" }), /* @__PURE__ */ React.createElement("path", { d: "M0 -64 C-34 -50 -44 -14 -30 8 C-20 22 20 22 30 8 C44 -14 34 -50 0 -64 Z", fill: "#e9d3e6", stroke: "#241f1a", strokeWidth: "3" }), /* @__PURE__ */ React.createElement("path", { d: "M0 -60 C-18 -44 -22 -14 -12 16", stroke: "#b98fb4", strokeWidth: "2", fill: "none" }), /* @__PURE__ */ React.createElement("path", { d: "M0 -60 C18 -44 22 -14 12 16", stroke: "#b98fb4", strokeWidth: "2", fill: "none" }), /* @__PURE__ */ React.createElement("circle", { cx: "-11", cy: "-22", r: "3.4", fill: "#241f1a" }), /* @__PURE__ */ React.createElement("circle", { cx: "11", cy: "-22", r: "3.4", fill: "#241f1a" }), /* @__PURE__ */ React.createElement("path", { d: "M-12 -10 Q0 0 12 -10", stroke: "#241f1a", strokeWidth: "3", fill: "none", strokeLinecap: "round" }), /* @__PURE__ */ React.createElement("circle", { cx: "-19", cy: "-12", r: "4", fill: "#e7a3a3", opacity: ".7" }), /* @__PURE__ */ React.createElement("circle", { cx: "19", cy: "-12", r: "4", fill: "#e7a3a3", opacity: ".7" }), /* @__PURE__ */ React.createElement("path", { d: "M-31 6 L27 -16 L31 -5 L-26 17 Z", fill: c, stroke: "#241f1a", strokeWidth: "2.5" }), /* @__PURE__ */ React.createElement("path", { d: "M14 4 L10 20 L16 15 L21 21 L22 5", fill: c, stroke: "#241f1a", strokeWidth: "2" }), /* @__PURE__ */ React.createElement("circle", { cx: "18", cy: "-3", r: "8", fill: "#b8892b", stroke: "#241f1a", strokeWidth: "2.5" }), /* @__PURE__ */ React.createElement("path", { d: "M30 -10 C42 -18 46 -34 44 -46", stroke: "#241f1a", strokeWidth: "4", fill: "none", strokeLinecap: "round" }), /* @__PURE__ */ React.createElement("circle", { cx: "44", cy: "-49", r: "5", fill: "#e9d3e6", stroke: "#241f1a", strokeWidth: "2.5" }));
  }
  function FrontPage({ game, viewerId }) {
    var _a;
    const r = game.results;
    const pres = r.cabinet[0];
    const winC = r.winnerColor;
    const me = game.players.find((p) => p.id === viewerId);
    const myPlace = me ? r.coalitionBoard.findIndex(([k]) => k === me.coalition) : -1;
    const won = me && me.coalition === winC;
    const head = (r.soloWinner ? `${pres.name} takes the patch` : `${PARTY_NAMES[winC].replace(/^The /, "")} wins`).toUpperCase();
    const sub = !me ? `${pres.name} sworn in as President` : won ? pres.id === me.id ? "You are the President!" : `You're in the Cabinet: ${(_a = r.cabinet.find((m) => m.id === me.id)) == null ? void 0 : _a.role}` : `You finished ${ORD[myPlace] || "in the race"} — a fine campaign`;
    const conf = [];
    for (let i = 0; i < 46; i++) {
      const a = i * 137.5 % 360, d = 30 + i * 53 % 120;
      conf.push({ x: 160 + Math.cos(a) * d * 1.3, y: 96 + Math.sin(a) * d * 0.55 - 10, c: PARTY_HEX[COLORS[i % 5]], rot: i * 47 % 180, w: 3 + i % 3 });
    }
    return /* @__PURE__ */ React.createElement("div", { className: "frontpage" }, /* @__PURE__ */ React.createElement("div", { className: "fp-top" }, /* @__PURE__ */ React.createElement("span", null, "Vol. V · Final Edition"), /* @__PURE__ */ React.createElement("span", null, "Five cents")), /* @__PURE__ */ React.createElement("div", { className: "fp-mast" }, "The Daily Bulb"), /* @__PURE__ */ React.createElement("div", { className: "fp-rule" }, /* @__PURE__ */ React.createElement("span", null, "All the news that's fit to sprout")), /* @__PURE__ */ React.createElement("div", { className: "fp-extra" }, "EXTRA! ELECTION CALLED"), /* @__PURE__ */ React.createElement("h2", { className: "fp-head", style: { color: PARTY_HEX[winC] } }, head), /* @__PURE__ */ React.createElement("div", { className: "fp-cols" }, /* @__PURE__ */ React.createElement("figure", { className: "fp-photo" }, /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 320 210", role: "img", "aria-label": `${pres.name} waving from the podium` }, /* @__PURE__ */ React.createElement("defs", null, /* @__PURE__ */ React.createElement("pattern", { id: "fpDots", width: "5", height: "5", patternUnits: "userSpaceOnUse" }, /* @__PURE__ */ React.createElement("circle", { cx: "2.5", cy: "2.5", r: "1.1", fill: "#241f1a", opacity: ".16" }))), /* @__PURE__ */ React.createElement("rect", { width: "320", height: "210", fill: "#efe6cf" }), /* @__PURE__ */ React.createElement("rect", { width: "320", height: "210", fill: "url(#fpDots)" }), /* @__PURE__ */ React.createElement("path", { d: "M160 0 L70 210 L250 210 Z", fill: "#fff8e1", opacity: ".7" }), /* @__PURE__ */ React.createElement("path", { d: "M0 14 Q80 40 160 18 Q240 40 320 14", stroke: "#241f1a", strokeWidth: "1.5", fill: "none" }), Array.from({ length: 12 }, (_, i) => {
      const x = 8 + i * 27;
      const y = 18 + Math.sin(i / 11 * Math.PI * 2) * 6 + (i % 6 === 3 ? 6 : 0);
      return /* @__PURE__ */ React.createElement("path", { key: i, d: `M${x} ${y} l12 4 l-6 14 z`, fill: PARTY_HEX[COLORS[i % 5]], stroke: "#241f1a", strokeWidth: "1" });
    }), conf.map((p, i) => /* @__PURE__ */ React.createElement("rect", { key: i, x: p.x, y: p.y, width: p.w, height: p.w * 1.8, fill: p.c, transform: `rotate(${p.rot} ${p.x} ${p.y})`, opacity: ".85" })), /* @__PURE__ */ React.createElement(Candidate, { color: winC, x: 160, y: 106, s: 1 }), /* @__PURE__ */ React.createElement("path", { d: "M104 140 L216 140 L206 210 L114 210 Z", fill: PARTY_HEX[winC], stroke: "#241f1a", strokeWidth: "3" }), /* @__PURE__ */ React.createElement("rect", { x: "98", y: "132", width: "124", height: "12", fill: "#6b4d2a", stroke: "#241f1a", strokeWidth: "3" }), /* @__PURE__ */ React.createElement("circle", { cx: "160", cy: "174", r: "17", fill: "#f4ecd8", stroke: "#241f1a", strokeWidth: "2.5" }), /* @__PURE__ */ React.createElement("text", { x: "160", y: "180", textAnchor: "middle", fontFamily: "Anton, sans-serif", fontSize: "15", fill: "#241f1a" }, "VOTE"), /* @__PURE__ */ React.createElement("path", { d: "M150 132 L144 118", stroke: "#241f1a", strokeWidth: "2.5" }), /* @__PURE__ */ React.createElement("circle", { cx: "143", cy: "115", r: "4", fill: "#241f1a" }), /* @__PURE__ */ React.createElement("rect", { x: "1.5", y: "1.5", width: "317", height: "207", fill: "none", stroke: "#241f1a", strokeWidth: "3" })), /* @__PURE__ */ React.createElement("figcaption", null, pres.name, " greets supporters in the Onion Patch. ", r.cabinet.length > 1 ? `Cabinet: ${r.cabinet.slice(1).map((m) => m.name).join(", ")}.` : "Never merged with anyone all game.")), /* @__PURE__ */ React.createElement("div", { className: "fp-story" }, /* @__PURE__ */ React.createElement("p", { className: "fp-sub" }, sub), r.coalitionBoard.slice(0, 5).map(([c, d], i) => /* @__PURE__ */ React.createElement("div", { key: c, className: "fp-row" }, /* @__PURE__ */ React.createElement("span", { className: "fp-n" }, i + 1), /* @__PURE__ */ React.createElement("span", { className: "fp-sw", style: { background: PARTY_HEX[c] } }), /* @__PURE__ */ React.createElement("b", null, c), /* @__PURE__ */ React.createElement("span", { className: "fp-v" }, d.finalTotal, "v"))), /* @__PURE__ */ React.createElement("p", { className: "fp-small" }, "Full returns, the Cabinet and the regional bonuses are below."))));
  }
  function Sheet({ children, onClose }) {
    return /* @__PURE__ */ React.createElement("div", { className: "soo-sheet-bg", onClick: onClose }, /* @__PURE__ */ React.createElement("div", { className: "soo-sheet soo", style: { minHeight: 0 }, role: "dialog", "aria-modal": "true", onClick: (e) => e.stopPropagation() }, children));
  }
  function GameOptions({ gameMode, setGameMode, debateOn, setDebateOn, disabled, note }) {
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("h3", { style: { fontSize: 16, marginBottom: 6 } }, "Game Mode"), /* @__PURE__ */ React.createElement("div", { className: "seg" }, /* @__PURE__ */ React.createElement("button", { className: `btn sm ${gameMode === "coalition" ? "gold" : "outline"}`, disabled, onClick: () => setGameMode("coalition") }, "Coalition — merge after Round 1"), /* @__PURE__ */ React.createElement("button", { className: `btn sm ${gameMode === "chaos" ? "gold" : "outline"}`, disabled, onClick: () => setGameMode("chaos") }, "Chaos — 5 independents, no merge, ever")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, opacity: 0.75, marginTop: 0, marginBottom: 12 } }, gameMode === "chaos" ? "Everyone stays their own campaign the whole game — no Consolidation checkpoint, no minority catch-up." : "Last place rolls up after Round 1; the resulting minority factions get an ongoing catch-up bonus.", note), /* @__PURE__ */ React.createElement("h3", { style: { fontSize: 16, marginBottom: 6 } }, "Debate Phase"), /* @__PURE__ */ React.createElement("div", { className: "seg" }, /* @__PURE__ */ React.createElement("button", { className: `btn sm ${debateOn ? "gold" : "outline"}`, disabled, onClick: () => setDebateOn(true) }, "Debate On"), /* @__PURE__ */ React.createElement("button", { className: `btn sm ${!debateOn ? "gold" : "outline"}`, disabled, onClick: () => setDebateOn(false) }, "Debate Off")), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, opacity: 0.75, marginTop: 0, marginBottom: 12 } }, debateOn ? "Rounds 2-5 open with a Debate phase before Card Play." : "Every round skips straight to Card Play — no Debate deck, no rank-based token costs.", note));
  }
  function LocalSetup({ kind, you, onStart }) {
    const [gameMode, setGameMode] = useState(store.get("gameMode", "coalition"));
    const [debateOn, setDebateOn] = useState(store.get("debateOn", true));
    const [seats, setSeats] = useState(() => store.get("passSeats", null) || [
      { type: "human", name: "" },
      { type: "bot", name: BOT_NAMES[1] },
      { type: "bot", name: BOT_NAMES[2] },
      { type: "bot", name: BOT_NAMES[3] }
    ]);
    const updateSeat = (i, patch) => setSeats(seats.map((s, idx) => idx === i ? { ...s, ...patch } : s));
    const start = () => {
      store.set("gameMode", gameMode);
      store.set("debateOn", debateOn);
      const bots = kind === "bots" ? [0, 1, 2, 3].map((i) => ({ type: "bot", name: BOT_NAMES[i] })) : seats;
      if (kind === "pass") store.set("passSeats", seats);
      let b = 0;
      const players = [
        { id: ME, name: you.trim() || "You", isBot: false },
        ...bots.map((s, i) => s.type === "bot" ? { id: "bot-" + i, name: BOT_NAMES[i + (kind === "bots" ? 0 : 1)] || `CPU ${i + 2}`, isBot: true } : { id: "p" + (i + 2), name: (s.name || "").trim() || `Player ${i + 2}`, isBot: false })
      ];
      const used = /* @__PURE__ */ new Set();
      players.forEach((p) => {
        if (!p.isBot) return;
        let n = p.name;
        if (used.has(n)) n = BOT_NAMES.find((x) => !used.has(x)) || `CPU ${++b}`;
        used.add(n);
        p.name = n;
      });
      onStart(players, gameMode === "chaos", !debateOn, kind);
    };
    return /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement(GameOptions, { gameMode, setGameMode, debateOn, setDebateOn }), kind === "bots" ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("h3", { style: { fontSize: 16, marginBottom: 4 } }, "Your rivals"), /* @__PURE__ */ React.createElement("div", { className: "opp" }, BOT_NAMES.slice(0, 4).map((n) => /* @__PURE__ */ React.createElement("span", { key: n }, /* @__PURE__ */ React.createElement(Pin, { color: "GREEN" }, "🤖"), n))), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, opacity: 0.75, marginTop: -4 } }, "Four CPU candidates, each with a campaign style of its own. You'll find out who was who when the election is called.")) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("h3", { style: { fontSize: 16, marginBottom: 4 } }, "Seats"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 13, opacity: 0.8, marginTop: 0 } }, "One device, five seats. Mix CPU bots and local humans however you like. You're Seat 1."), seats.map((s, i) => /* @__PURE__ */ React.createElement("div", { className: "seat-row", key: i }, /* @__PURE__ */ React.createElement("span", null, "Seat ", i + 2, ":"), /* @__PURE__ */ React.createElement("select", { className: "input", style: { width: 150 }, value: s.type, onChange: (e) => updateSeat(i, { type: e.target.value }), "aria-label": `Seat ${i + 2}` }, /* @__PURE__ */ React.createElement("option", { value: "bot" }, "CPU Bot"), /* @__PURE__ */ React.createElement("option", { value: "human" }, "Local Human")), s.type === "human" ? /* @__PURE__ */ React.createElement("input", { className: "input", style: { width: 160, flex: "1 1 140px" }, placeholder: `Player ${i + 2} name`, maxLength: 16, value: s.name, onChange: (e) => updateSeat(i, { name: e.target.value }) }) : /* @__PURE__ */ React.createElement("span", { style: { fontStyle: "italic", opacity: 0.8 } }, BOT_NAMES[i + 1])))), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("button", { className: "btn gold lg", style: { width: "100%" }, onClick: start }, "Deal Hands & Start"));
  }
  function Lobby({ doc, onEdit, onBegin, onLeave }) {
    const isHost = doc.host === ME;
    const seatsList = doc.seats || [];
    const slots = [...seatsList, ...Array(Math.max(0, 5 - seatsList.length)).fill(null)];
    const openSeats = 5 - seatsList.length;
    const opts = doc.opts || {};
    const gameMode = opts.gameMode || "coalition";
    const debateOn = opts.debateOn !== false;
    const setOpt = (k, v) => onEdit((d) => {
      if (d.host !== ME || d.status !== "lobby") return false;
      d.opts = { ...d.opts || {}, [k]: v };
    });
    const addBot = () => onEdit((d) => {
      if (d.seats.length >= 5 || d.status !== "lobby") return false;
      const used = new Set(d.seats.map((s) => s.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || `CPU ${d.seats.length + 1}`;
      d.seats.push({ cid: "bot-" + d.seats.length + "-" + name.replace(/\W/g, ""), name, bot: true });
    });
    const fillWithBots = () => onEdit((d) => {
      if (d.status !== "lobby") return false;
      const used = new Set(d.seats.map((s) => s.name));
      while (d.seats.length < 5) {
        const name = BOT_NAMES.find((n) => !used.has(n)) || `CPU ${d.seats.length + 1}`;
        used.add(name);
        d.seats.push({ cid: "bot-" + d.seats.length + "-" + name.replace(/\W/g, ""), name, bot: true });
      }
    });
    const removeSeat = (cid) => onEdit((d) => {
      if (d.host !== ME || d.status !== "lobby") return false;
      d.seats = d.seats.filter((s) => s.cid !== cid);
    });
    const copyLink = async () => {
      const url = location.origin + location.pathname + "?room=" + doc.code;
      try {
        await navigator.clipboard.writeText(url);
        window.dispatchEvent(new CustomEvent("soo-note", { detail: "Invite link copied." }));
      } catch (e) {
        window.prompt("Copy this invite link:", url);
      }
    };
    return /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h2", { style: { marginTop: 0 } }, "The Caucus Room"), /* @__PURE__ */ React.createElement("p", null, "Room code: ", /* @__PURE__ */ React.createElement("span", { id: "lobbyCode", className: "mono", style: { fontWeight: 700, fontSize: 22, letterSpacing: "0.12em" } }, doc.code), /* @__PURE__ */ React.createElement("br", null), "Share it with the other candidates, or fill empty seats with CPU bots below."), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("button", { className: "btn sm outline", onClick: copyLink }, "Copy invite link")), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 8 } }, slots.map((p, i) => /* @__PURE__ */ React.createElement("div", { className: "row", key: i, style: { gap: 8 } }, /* @__PURE__ */ React.createElement(Pin, { color: (p == null ? void 0 : p.bot) ? "GREEN" : p ? "BLUE" : null }, i + 1), /* @__PURE__ */ React.createElement("span", { style: { flex: 1 } }, p ? p.name + (p.cid === ME ? " (you)" : p.bot ? " (CPU)" : "") + (p.cid === doc.host ? " — Chair" : "") : /* @__PURE__ */ React.createElement("i", { style: { opacity: 0.6 } }, "Empty seat")), (p == null ? void 0 : p.bot) && isHost && /* @__PURE__ */ React.createElement("button", { className: "btn sm outline", onClick: () => removeSeat(p.cid) }, "Remove")))), /* @__PURE__ */ React.createElement("div", { className: "divider" }), /* @__PURE__ */ React.createElement(GameOptions, { gameMode, setGameMode: (m) => setOpt("gameMode", m), debateOn, setDebateOn: (v) => setOpt("debateOn", v), disabled: !isHost, note: !isHost ? " (only the Chair can change this)" : "" }), /* @__PURE__ */ React.createElement("div", { className: "divider" }), openSeats > 0 && isHost && /* @__PURE__ */ React.createElement("div", { className: "row", style: { marginBottom: 10 } }, /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: addBot }, "Add 1 CPU Candidate"), /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: fillWithBots }, "Fill Remaining ", openSeats, " Seat", openSeats === 1 ? "" : "s", " with CPUs")), openSeats > 0 && /* @__PURE__ */ React.createElement("p", { style: { opacity: 0.8 } }, "Waiting for ", openSeats, " more candidate(s)… or add CPU bots to start now."), openSeats === 0 && isHost && /* @__PURE__ */ React.createElement("button", { className: "btn gold lg", style: { width: "100%" }, onClick: onBegin }, "Begin the Campaign — Deal Hands"), openSeats === 0 && !isHost && /* @__PURE__ */ React.createElement("p", null, "Waiting for the Chair to deal hands…"), /* @__PURE__ */ React.createElement("div", { className: "row", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("button", { className: "btn sm outline", onClick: onLeave }, "Leave the room")));
  }
  function StartScreen({ hidden, name, setName, tab, setTab, contRef, onLocal, onCreate, onJoin, doc, roomEdit, onBegin, onLeaveLobby, onSim, introOpen, setIntroOpen, busy, err }) {
    const inRoom = !!doc && doc.status === "lobby";
    return /* @__PURE__ */ React.createElement("div", { className: `wrap ${hidden ? "hidden" : ""}` }, /* @__PURE__ */ React.createElement("div", { ref: contRef }), introOpen ? /* @__PURE__ */ React.createElement(Splash, { onContinue: () => setIntroOpen(false) }) : /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", marginTop: -6 } }, /* @__PURE__ */ React.createElement("button", { className: "linkish", onClick: () => setIntroOpen(true) }, "New here? Here's the idea.")), /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("label", { htmlFor: "sooName", style: { fontFamily: "'Anton', sans-serif", textTransform: "uppercase", letterSpacing: "0.03em" } }, "Your name"), /* @__PURE__ */ React.createElement("input", { id: "sooName", className: "input", placeholder: "Your name", maxLength: 16, value: name, onChange: (e) => setName(e.target.value), style: { marginTop: 4, marginBottom: 10 }, autoComplete: "nickname" }), /* @__PURE__ */ React.createElement("div", { className: "mode-tabs", role: "tablist" }, [["bots", "Vs bots"], ["pass", "Pass and play"], ["online", "Online"]].map(([k, l]) => /* @__PURE__ */ React.createElement("button", { key: k, role: "tab", "aria-selected": tab === k, onClick: () => setTab(k) }, l))), tab === "bots" && /* @__PURE__ */ React.createElement(LocalSetup, { kind: "bots", you: name, onStart: onLocal }), tab === "pass" && /* @__PURE__ */ React.createElement(LocalSetup, { kind: "pass", you: name, onStart: onLocal }), /* @__PURE__ */ React.createElement("div", { className: tab === "online" ? "" : "hidden" }, /* @__PURE__ */ React.createElement("div", { id: "onlineStart", className: inRoom ? "hidden" : "" }, /* @__PURE__ */ React.createElement("div", { className: "grid2" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 4 } }, "Start a Caucus"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 14, opacity: 0.8 } }, "Found a new room for 5 players. Empty seats can be CPU candidates."), /* @__PURE__ */ React.createElement("button", { className: "btn", style: { width: "100%" }, id: "createRoom", disabled: busy, onClick: onCreate }, "Found Caucus")), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 4 } }, "Join a Caucus"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: 14, opacity: 0.8 } }, "Enter the 5-letter room code a friend gave you."), /* @__PURE__ */ React.createElement("div", { className: "row", style: { flexWrap: "nowrap" } }, /* @__PURE__ */ React.createElement("input", { id: "joinCode", className: "input mono", placeholder: "ROOM CODE", maxLength: 8, defaultValue: "", style: { textTransform: "uppercase", letterSpacing: "0.15em", flex: 1, minWidth: 0 }, onKeyDown: (e) => {
      if (e.key === "Enter") document.getElementById("joinRoom").click();
    } }), /* @__PURE__ */ React.createElement("button", { className: "btn gold", id: "joinRoom", disabled: busy, onClick: () => onJoin(document.getElementById("joinCode").value) }, "Join")))), /* @__PURE__ */ React.createElement("p", { className: "netnote" }, adapter.kind === "supabase" ? "Online rooms are ready." : adapter.petWorld ? "You're playing inside Pet World." : adapter.kind === "local" ? "Online rooms aren't set up on this site yet, so room codes only work between tabs in this browser." : "Online rooms are ready.")), inRoom && /* @__PURE__ */ React.createElement(Lobby, { doc, onEdit: roomEdit, onBegin, onLeave: onLeaveLobby })), err && /* @__PURE__ */ React.createElement("p", { style: { color: "#a6362c", fontWeight: 700, marginBottom: 0 }, role: "alert" }, err)), /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center" } }, /* @__PURE__ */ React.createElement("button", { className: "linkish", onClick: onSim }, "Balance lab: run simulations")));
  }
  function adviceFor(game, viewerId, ctx) {
    var _a;
    if (!game) return "";
    const s = O.stageOf(game);
    const name = (id) => {
      var _a2;
      return ((_a2 = game.players.find((p) => p.id === id)) == null ? void 0 : _a2.name) || "someone";
    };
    const w = O.waiting(game);
    const chairWait = w.length === 1 && w[0] === game.chair;
    if (s === "end") return "💡 The election has been called. See who forms the government below.";
    if (s === "consolidation") return ctx.isChair ? game.consolidation1Done ? "💡 Consolidation is done. Tap Continue to Round 2." : "💡 Round 1 is over. Tap Run Consolidation: last place rolls up into the faction just above." : "💡 Waiting for the Chair to run Consolidation…";
    if (s === "debate") {
      if (game.debateResolved) return ctx.isChair ? "💡 Debate is done. Tap Move to Card Play." : "💡 Debate is done. Waiting for the Chair to open Card Play…";
      if (w[0] === viewerId) return `💡 Your Debate turn: use ${((_a = DEBATE_MAP[game.debateActionId]) == null ? void 0 : _a.name) || "the action"} or pass.`;
      return `💡 Debate: waiting on ${name(w[0])}…`;
    }
    if (s === "cardplay") {
      if (ctx.curtain) return "💡 Pass the device: each candidate plays in private.";
      if (viewerId && w.includes(viewerId)) return "💡 Choose a State for each card you want to play, then Lock In.";
      return `💡 You're locked in. Waiting on ${w.map(name).join(", ")}…`;
    }
    if (chairWait && (game.tokenTurnIdx || 0) >= game.players.length) return ctx.isChair ? "💡 Nudging is done. Tap Finalize Round & Continue." : "💡 Waiting for the Chair to finalize the round…";
    if (game.pendingCatch && game.pendingCatch.playerId === w[0]) return w[0] === viewerId || ctx.localTurn ? `💡 ${ctx.localTurn && w[0] !== viewerId ? name(w[0]) + ": c" : "C"}aught! Double down or withdraw.` : `💡 ${name(w[0])} got caught and is deciding…`;
    if (w[0] === viewerId || ctx.localTurn) return `💡 ${ctx.localTurn && w[0] !== viewerId ? name(w[0]) + "'s" : "Your"} Nudge turn: nudge a play (pay, then roll) or pass.`;
    return `💡 Results are in. ${name(w[0])} is deciding whether to nudge…`;
  }
  function App() {
    var _a, _b, _c;
    const [screen, setScreen] = useState("start");
    const [mode, setMode] = useState(null);
    const [game, setGame] = useState(null);
    const [doc, setDoc] = useState(null);
    const [name, setNameState] = useState(() => profile.name() || store.get("name", ""));
    const [tab, setTab] = useState("bots");
    const [introOpen, setIntroOpen] = useState(() => !store.get("seenIntro", false));
    const [showHelp, setShowHelp] = useState(false);
    const [menu, setMenu] = useState(false);
    const [confirm, setConfirm] = useState(null);
    const [paused, setPaused] = useState(false);
    const [fast, setFast] = useState(() => store.get("fastBots", false));
    const [sound, setSound] = useState(soundOn());
    const [reveal, setReveal] = useState(null);
    const [beat, setBeat] = useState(null);
    const [thinking, setThinking] = useState(null);
    const [notice, setNotice] = useState(null);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const [lastSetup, setLastSetup] = useState(null);
    const gameRef = useRef(null), modeRef = useRef(null), roomRef = useRef(null), pausedRef = useRef(false), docRef = useRef(null);
    const contRef = useRef(null), contApi = useRef(null);
    const beatQ = useRef([]), beatT = useRef(null), seenFx = useRef(0), postedRef = useRef({});
    const fastRef = useRef(fast);
    useEffect(() => {
      window.__soo = Object.assign(window.__soo || {}, { game: () => gameRef.current, doc: () => docRef.current, me: ME });
    }, []);
    fastRef.current = fast;
    gameRef.current = game;
    modeRef.current = mode;
    pausedRef.current = paused;
    docRef.current = doc;
    const setName = (n) => {
      setNameState(n);
      store.set("name", n);
      profile.setName(n.trim());
    };
    const say = useCallback((t) => {
      setNotice(t);
      clearTimeout(say.t);
      say.t = setTimeout(() => setNotice(null), 2600);
    }, []);
    useEffect(() => {
      const h = (e) => say(e.detail);
      window.addEventListener("soo-note", h);
      return () => window.removeEventListener("soo-note", h);
    }, [say]);
    useEffect(() => {
      if (!introOpen) store.set("seenIntro", true);
    }, [introOpen]);
    const [beatBusy, setBeatBusy] = useState(false);
    const pump = useCallback(() => {
      if (beatT.current) return;
      const next = beatQ.current.shift();
      if (!next) {
        setBeat(null);
        setBeatBusy(false);
        return;
      }
      beatT.current = "showing";
      setBeat(next);
      setBeatBusy(true);
    }, []);
    useEffect(() => {
      if (!beat || beatT.current !== "showing") return;
      const ms = fastRef.current ? 380 : beat.k === "submit" ? 900 : beat.last ? 1500 : 1100;
      let raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          beatT.current = setTimeout(() => {
            beatT.current = null;
            pump();
          }, ms);
        });
      });
      return () => cancelAnimationFrame(raf);
    }, [beat]);
    const skipBeats = () => {
      beatQ.current = [];
      if (typeof beatT.current === "number") clearTimeout(beatT.current);
      beatT.current = null;
      setBeat(null);
      setBeatBusy(false);
      setThinking(null);
    };
    const showFx = (f, g) => {
      if (["round", "stage", "reveal"].includes(f.k) || !f.pid) return true;
      const p = g.players.find((x) => x.id === f.pid);
      if (p && p.isBot) return true;
      return modeRef.current === "online" && f.pid !== ME;
    };
    useEffect(() => {
      if (!game) return;
      const fresh = (game.fx || []).filter((f) => f.n > seenFx.current);
      seenFx.current = Math.max(seenFx.current, game.fxN || 0);
      fresh.forEach((f) => {
        if (showFx(f, game)) f.steps.forEach((t, i) => beatQ.current.push({ text: t, stateId: f.stateId, k: f.k, roll: i === 1 && f.k === "nudge", last: i === f.steps.length - 1 && f.steps.length > 1 }));
      });
      if (beatQ.current.length) {
        setBeatBusy(true);
        pump();
      }
    }, [game && game.fxN, game && game.gid]);
    useEffect(() => {
      document.querySelectorAll(".hand-card.hot").forEach((e) => e.classList.remove("hot"));
      if (!beat || !beat.stateId) return;
      const el = document.querySelector(`[data-sid="${beat.stateId}"]`);
      if (!el) return;
      el.classList.add("hot");
      const r = el.getBoundingClientRect();
      if (r.bottom < 70 || r.top > window.innerHeight - 40) el.scrollIntoView({ behavior: fastRef.current ? "auto" : "smooth", block: "center" });
    }, [beat]);
    const saveNow = (g, m) => {
      if (!g || m !== "bots" && m !== "pass") return;
      if (O.isOver(g)) {
        Saves.clearLocal();
        return;
      }
      const st = O.stageOf(g);
      const where = st === "debate" ? "Debate" : st === "cardplay" ? "Card Play" : st === "results" ? "Results" : st === "consolidation" ? "Consolidation" : "";
      Saves.saveLocal({ v: 1, game: g, mode: m, setup: lastSetupRef.current }, { label: m === "bots" ? "Caucus vs 4 bots" : "One-device caucus", detail: `Round ${g.round} of 5${where ? " · " + where : ""}` });
    };
    const lastSetupRef = useRef(null);
    lastSetupRef.current = lastSetup;
    const setLocalGame = (g) => {
      gameRef.current = g;
      setGame(g);
      saveNow(g, modeRef.current);
    };
    const dispatch = useCallback((pid, a) => {
      const act2 = { ...a, at: Date.now() };
      if (modeRef.current === "online") {
        const room = roomRef.current;
        if (!room) return;
        room.edit((d) => {
          if (d.paused || d.status !== "play" || !d.game) return false;
          try {
            d.game = O.apply(d.game, pid, act2);
          } catch (e) {
            console.warn("refused:", e.message);
            return false;
          }
        });
        return;
      }
      if (pausedRef.current) return;
      let next;
      try {
        next = O.apply(gameRef.current, pid, act2);
      } catch (e) {
        console.warn("refused:", e.message);
        say(e.message);
        return;
      }
      setLocalGame(next);
    }, [say]);
    const humans = game ? game.players.filter((p) => !p.isBot) : [];
    const passMode = mode === "pass" && humans.length > 1;
    const stage = game ? O.stageOf(game) : null;
    const waitIds = game ? O.waiting(game) : [];
    const isChair = mode !== "online" ? true : !!game && game.chair === ME;
    let viewer = mode === "online" ? ME : (_a = humans[0]) == null ? void 0 : _a.id;
    let curtainFor = null;
    if (game && mode === "pass") {
      if (stage === "cardplay") {
        const pending = humans.filter((p) => !(game.submitted || {})[p.id]);
        const rs = pending.find((p) => `${game.round}:cp:${p.id}` === reveal);
        viewer = rs ? rs.id : null;
      } else if (stage === "debate" && !game.debateResolved) {
        const tp = game.players.find((p) => p.id === waitIds[0]);
        if (tp && !tp.isBot) {
          if (passMode && reveal !== `${game.round}:db:${tp.id}`) curtainFor = tp;
          else viewer = tp.id;
        } else viewer = null;
      } else if (stage === "results") {
        const tp = game.players.find((p) => p.id === waitIds[0]);
        viewer = tp && !tp.isBot ? tp.id : (_b = humans[0]) == null ? void 0 : _b.id;
      }
    }
    const act = useCallback((a, pid) => dispatch(pid || viewer, a), [dispatch, viewer]);
    const actChair = useCallback((a) => {
      var _a2;
      return dispatch(mode === "online" ? ME : (_a2 = gameRef.current) == null ? void 0 : _a2.chair, a);
    }, [dispatch, mode]);
    const runsBots = mode === "bots" || mode === "pass" || mode === "online" && !!doc && doc.host === ME;
    const isPaused = mode === "online" ? !!(doc && doc.paused) : paused;
    useEffect(() => {
      if (!game || !runsBots || isPaused || beatBusy || O.isOver(game) || screen !== "game") return;
      const botId = O.waiting(game).find((id) => {
        var _a2;
        return (_a2 = game.players.find((p) => p.id === id)) == null ? void 0 : _a2.isBot;
      });
      if (!botId) return;
      const bot = game.players.find((p) => p.id === botId);
      const st = O.stageOf(game);
      const quiet = st === "cardplay";
      const ms = fast ? 220 : quiet ? 450 : 850;
      if (!quiet) setThinking(st === "results" ? `${bot.name} is looking over the results…` : `${bot.name} is thinking…`);
      const t = setTimeout(() => {
        setThinking(null);
        if (modeRef.current === "online") {
          const room = roomRef.current;
          if (!room) return;
          room.edit((d) => {
            if (d.paused || !d.game) return false;
            const a = B.botAction(d.game, botId);
            if (!a) return false;
            try {
              d.game = O.apply(d.game, botId, { ...a, at: Date.now() });
            } catch (e) {
              console.warn("bot refused:", e.message);
              return false;
            }
          });
        } else {
          const a = B.botAction(gameRef.current, botId);
          if (a) dispatch(botId, a);
        }
      }, ms);
      return () => {
        clearTimeout(t);
        setThinking(null);
      };
    }, [game && game.v, game && game.gid, runsBots, isPaused, beatBusy, fast, screen]);
    const soundStateRef = useRef({ submittedCount: 0, debateResolved: false, round: 0, initialized: false });
    useEffect(() => {
      var _a2;
      if (!game) {
        soundStateRef.current.initialized = false;
        return;
      }
      const s = soundStateRef.current;
      const submittedCount = Object.keys(game.submitted || {}).length;
      const playerCount = ((_a2 = game.players) == null ? void 0 : _a2.length) || 5;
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
    useEffect(() => {
      if (game && screen === "game") window.scrollTo({ top: 0 });
    }, [game && game.round, stage, game && game.phase]);
    useEffect(() => {
      if (!game || !O.isOver(game) || !game.results) return;
      const matchId = `${mode === "online" && doc ? doc.code : "local"}-${game.gid}`;
      if (postedRef.current[matchId]) return;
      postedRef.current[matchId] = true;
      const r = game.results;
      const placeOf = (c) => r.coalitionBoard.findIndex(([k]) => k === c) + 1;
      const detail = {
        type: "arcade:result",
        v: 1,
        game: "state-of-the-onion",
        matchId,
        mode: mode === "online" ? "online" : humans.length > 1 ? "pass" : "bots",
        rounds: game.round,
        players: game.players.map((p) => ({
          name: p.name,
          cid: p.isBot ? null : mode === "online" ? p.id : p.id === ME ? ME : null,
          bot: !!p.isBot,
          local: !p.isBot && (mode !== "online" || p.id === ME),
          place: placeOf(p.coalition),
          won: p.coalition === r.winnerColor,
          score: p.personalVotes
        }))
      };
      try {
        if (window.parent !== window) window.parent.postMessage(detail, "*");
      } catch (e) {
      }
      try {
        window.dispatchEvent(new CustomEvent("arcade:result", { detail }));
      } catch (e) {
      }
      if (mode === "online" && doc) Saves.forgetRoom(doc.code);
      if (mode !== "online") Saves.clearLocal();
    }, [game && game.phase]);
    const freshView = (g) => {
      skipBeats();
      seenFx.current = g ? g.fxN || 0 : 0;
      setReveal(null);
      setPaused(false);
    };
    const startLocal = (players, noMerge, noDebate, kind, sure) => {
      if (!sure && Saves.loadLocal()) {
        setConfirm({ title: "Start a new game?", text: "You have a saved game on this device. A new one replaces it.", yes: "Start new", no: "Keep it", onYes: () => startLocal(players, noMerge, noDebate, kind, true) });
        return;
      }
      unlockAudio();
      const seed = Math.random() * 4294967296 >>> 0;
      const g = O.newGame({ seed, players, noMerge, noDebate, at: Date.now() });
      g.gid = seed;
      leaveRoomQuiet();
      setLastSetup({ players, noMerge, noDebate, kind });
      lastSetupRef.current = { players, noMerge, noDebate, kind };
      freshView(g);
      seenFx.current = 0;
      modeRef.current = kind;
      setMode(kind);
      setLocalGame(g);
      setScreen("game");
      window.scrollTo(0, 0);
    };
    const resumeLocal = (save) => {
      const p = save && save.payload;
      if (!p || !p.game || !Array.isArray(p.game.players)) {
        Saves.clearLocal();
        contApi.current && contApi.current.render();
        return say("That saved game could not be read.");
      }
      unlockAudio();
      leaveRoomQuiet();
      const g = clone(p.game);
      if (g.cardPlayStartedAt && save.at) g.cardPlayStartedAt += Math.max(0, Date.now() - save.at);
      setLastSetup(p.setup || null);
      lastSetupRef.current = p.setup || null;
      freshView(g);
      modeRef.current = p.mode || "bots";
      setMode(p.mode || "bots");
      gameRef.current = g;
      setGame(g);
      setScreen("game");
      window.scrollTo(0, 0);
    };
    const toStart = () => {
      skipBeats();
      Saves.closePause();
      setPaused(false);
      setMenu(false);
      setScreen("start");
      setGame(null);
      gameRef.current = null;
      setMode(null);
      modeRef.current = null;
      setTimeout(() => contApi.current && contApi.current.render(), 0);
      window.scrollTo(0, 0);
    };
    const saveAndQuit = () => {
      saveNow(gameRef.current, modeRef.current);
      Saves.flush();
      toStart();
    };
    const endGame = () => setConfirm({ title: "End this game?", text: "The saved game is thrown away.", yes: "End it", no: "Keep playing", onYes: () => {
      Saves.clearLocal();
      toStart();
    } });
    const onDoc = useCallback((d) => {
      if (!d) return;
      docRef.current = d;
      setDoc(d);
      if (d.status === "closed") {
        say("The Chair closed the room.");
        leaveRoomQuiet();
        return;
      }
      if (d.status === "lobby") {
        if (!(d.seats || []).some((s) => s.cid === ME)) {
          leaveRoomQuiet();
        }
        return;
      }
      if (d.status === "play" && d.game) {
        if (!d.game.players.some((p) => p.id === ME)) {
          say("That game has already started.");
          leaveRoomQuiet();
          return;
        }
        if (O.isOver(d.game)) Saves.forgetRoom(d.code);
        else Saves.rememberRoom(d.code, { label: "Caucus of 5", detail: `Round ${d.game.round} of 5` });
        const prev = gameRef.current;
        if (!prev || prev.gid !== d.game.gid) {
          freshView(d.game);
        }
        gameRef.current = d.game;
        setGame(d.game);
        if (modeRef.current !== "online") {
          modeRef.current = "online";
          setMode("online");
        }
        setScreen((s) => s === "sim" ? s : "game");
      }
    }, [say]);
    const leaveRoomQuiet = () => {
      if (roomRef.current) {
        roomRef.current.stop();
        roomRef.current = null;
      }
      docRef.current = null;
      setDoc(null);
    };
    const enterRoom = (room) => {
      if (roomRef.current && roomRef.current !== room) roomRef.current.stop();
      roomRef.current = room;
      room.start(1e3);
      onDoc(room.doc);
      setIntroOpen(false);
      setTab("online");
      setTimeout(() => {
        const el = document.getElementById("lobbyCode");
        if (el) el.closest(".card-panel").scrollIntoView({ block: "start" });
      }, 60);
    };
    const createRoom = async () => {
      if (!name.trim()) {
        setErr("Enter your name first.");
        return;
      }
      setErr("");
      setBusy(true);
      unlockAudio();
      try {
        for (let i = 0; i < 5; i++) {
          const code = Net.newCode();
          const room = Net.Room(adapter, code, onDoc);
          const ok = await room.edit((d) => {
            if (d.rev > 0) return false;
            Object.assign(d, { code, host: ME, status: "lobby", game: null, seats: [{ cid: ME, name: name.trim(), bot: false }], opts: { gameMode: store.get("gameMode", "coalition"), debateOn: store.get("debateOn", true) } });
          });
          if (ok) {
            enterRoom(room);
            return;
          }
          room.stop();
        }
        setErr("Couldn't reach the server. Check your connection and try again.");
      } finally {
        setBusy(false);
      }
    };
    const joinRoom = async (raw) => {
      const code = String(raw || "").trim().toUpperCase();
      if (!/^[A-Z0-9]{4,8}$/.test(code)) {
        setErr("Enter a room code.");
        return;
      }
      setErr("");
      setBusy(true);
      unlockAudio();
      try {
        const room = Net.Room(adapter, code, onDoc);
        const d = await room.refresh();
        if (!d) {
          room.stop();
          setErr(room.offline ? "Couldn't reach the server." : "No room found with that code.");
          return;
        }
        if (d.status === "play") {
          if (d.game && d.game.players.some((p) => p.id === ME)) {
            enterRoom(room);
            return;
          }
          room.stop();
          setErr("That caucus has already started.");
          return;
        }
        if (!(d.seats || []).some((s) => s.cid === ME)) {
          if (!name.trim()) {
            room.stop();
            setErr("Enter your name first.");
            return;
          }
          const ok = await room.edit((x) => {
            if (x.status !== "lobby" || x.seats.length >= 5) return false;
            if (x.seats.some((s) => s.cid === ME)) return;
            x.seats.push({ cid: ME, name: name.trim(), bot: false });
          });
          if (!ok) {
            room.stop();
            setErr("That room is full (5 players) or already playing.");
            return;
          }
        }
        enterRoom(room);
      } finally {
        setBusy(false);
      }
    };
    const joinRef = useRef(null);
    joinRef.current = joinRoom;
    const roomEdit = (fn) => roomRef.current && roomRef.current.edit(fn);
    const beginOnline = () => roomEdit((d) => {
      if (d.status !== "lobby" || d.host !== ME || d.seats.length < 5) return false;
      const seed = Math.random() * 4294967296 >>> 0;
      const o = d.opts || {};
      d.game = O.newGame({ seed, roomCode: d.code, players: d.seats.map((s) => ({ id: s.cid, name: s.name, isBot: !!s.bot })), noMerge: o.gameMode === "chaos", noDebate: o.debateOn === false, chair: ME, at: Date.now() });
      d.game.gid = seed;
      d.status = "play";
      d.open = false;
    });
    const leaveLobby = async () => {
      const room = roomRef.current;
      if (!room) return;
      await room.edit((d) => {
        if (d.status !== "lobby") return false;
        d.seats = d.seats.filter((s) => s.cid !== ME);
        if (d.host === ME) {
          const h = d.seats.find((s) => !s.bot);
          if (h) d.host = h.cid;
          else d.status = "closed";
        }
      });
      leaveRoomQuiet();
    };
    const leaveForNow = () => {
      leaveRoomQuiet();
      toStart();
    };
    const leaveForGood = () => setConfirm({ title: "Leave for good?", text: "The room comes off your Continue list. The others can't finish without you.", yes: "Leave for good", no: "Stay", onYes: () => {
      if (docRef.current) Saves.forgetRoom(docRef.current.code);
      leaveRoomQuiet();
      toStart();
    } });
    const pause = () => {
      setMenu(false);
      if (mode === "online") {
        roomEdit((d) => {
          if (d.paused || d.status !== "play") return false;
          d.paused = { by: name.trim() || "Someone", cid: ME, at: Date.now() };
        });
        return;
      }
      setPaused(true);
      pausedRef.current = true;
      skipBeats();
      saveNow(gameRef.current, modeRef.current);
      Saves.flush();
    };
    const resume = () => {
      if (mode === "online") {
        roomEdit((d) => {
          if (!d.paused) return false;
          if (d.game && d.game.cardPlayStartedAt) d.game.cardPlayStartedAt += Math.max(0, Date.now() - (d.paused.at || Date.now()));
          d.paused = null;
        });
        return;
      }
      const g = gameRef.current;
      if (g && g.cardPlayStartedAt && pausedAt.current) {
        const g2 = { ...g, cardPlayStartedAt: g.cardPlayStartedAt + (Date.now() - pausedAt.current) };
        setLocalGame(g2);
      }
      setPaused(false);
      pausedRef.current = false;
    };
    const pausedAt = useRef(null);
    useEffect(() => {
      const p = mode === "online" ? doc && doc.paused : paused;
      if (p && screen === "game") {
        if (mode !== "online") pausedAt.current = pausedAt.current || Date.now();
        const title = mode === "online" ? p.cid === ME ? "You paused the game" : `Paused by ${p.by}` : "Paused";
        Saves.pauseSheet({ title, text: mode === "online" ? "No moves until someone resumes." : "The bots are waiting. Your game is saved.", resume, quit: mode === "online" ? leaveForNow : saveAndQuit, quitLabel: mode === "online" ? "Leave for now" : "Save and quit" });
      } else {
        pausedAt.current = null;
        Saves.closePause();
      }
    }, [mode === "online" ? doc && doc.paused && doc.paused.at : paused, screen]);
    useEffect(() => {
      contApi.current = Saves.mountContinue(contRef.current, {
        local: (s) => resumeLocal(s),
        room: (code) => {
          setTab("online");
          joinRef.current(code);
        }
      });
      if (Saves.wantsResume()) {
        const s = Saves.loadLocal();
        if (s) resumeLocal(s);
      }
      const q = new URLSearchParams(location.search);
      if (q.get("room")) {
        setTab("online");
        const el = document.getElementById("joinCode");
        if (el && !el.value) el.value = q.get("room").toUpperCase();
      }
    }, []);
    useEffect(() => {
      if (screen === "start" && contApi.current) contApi.current.render();
    }, [screen]);
    const toggleFast = () => {
      const v = !fast;
      setFast(v);
      store.set("fastBots", v);
    };
    const toggleSound = () => {
      const v = !sound;
      setSound(v);
      try {
        localStorage.setItem("soo:sound", v ? "on" : "off");
      } catch (e) {
      }
    };
    const playAgain = () => {
      const s = lastSetupRef.current;
      if (s) startLocal(s.players, s.noMerge, s.noDebate, s.kind, true);
      else toStart();
    };
    const localTurn = mode !== "online" && stage === "results" && waitIds[0] && !((_c = game.players.find((p) => p.id === waitIds[0])) == null ? void 0 : _c.isBot);
    const advice = adviceFor(game, viewer, { isChair, curtain: mode === "pass" && stage === "cardplay" && !viewer || !!curtainFor, localTurn });
    const barText = notice ? { cls: "note", text: notice } : beat ? { cls: "beat", text: beat.text, roll: beat.roll } : thinking ? { cls: "think", text: thinking } : { cls: "", text: advice };
    const showSkip = !!beat || beatBusy;
    const pendingPass = game && mode === "pass" && stage === "cardplay" ? humans.filter((p) => !(game.submitted || {})[p.id]) : [];
    const viewerPlayer = game && viewer ? game.players.find((p) => p.id === viewer) : null;
    const roundBody = () => {
      var _a2;
      if (!game) return null;
      if (game.phase === "consolidation") return /* @__PURE__ */ React.createElement(ConsolidationScreen, { game, isHost: isChair, actChair });
      if (game.phase === "end") return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "wrap", style: { paddingBottom: 0 } }, /* @__PURE__ */ React.createElement(FrontPage, { game, viewerId: mode === "online" ? ME : (_a2 = humans[0]) == null ? void 0 : _a2.id })), /* @__PURE__ */ React.createElement(EndScreen, { game }, /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, /* @__PURE__ */ React.createElement("h3", { style: { marginTop: 0 } }, "Who the CPU candidates were"), game.players.filter((p) => p.isBot).map((p) => /* @__PURE__ */ React.createElement("p", { key: p.id, style: { fontSize: 14, margin: "4px 0" } }, /* @__PURE__ */ React.createElement("b", null, p.name), " — ", botPersonality(p.name).label)), /* @__PURE__ */ React.createElement("div", { className: "endbtns" }, mode !== "online" && /* @__PURE__ */ React.createElement("button", { className: "btn gold lg", onClick: playAgain }, "Play again"), /* @__PURE__ */ React.createElement("button", { className: "btn outline lg", onClick: () => {
        if (mode === "online") leaveRoomQuiet();
        toStart();
      } }, "Back to the start")))));
      const top = /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(EventBanner, { game }), /* @__PURE__ */ React.createElement("div", { className: "standings-slot" }, /* @__PURE__ */ React.createElement(StandingsPanel, { game })));
      if (stage === "debate") {
        return /* @__PURE__ */ React.createElement("div", { className: "wrap round" }, top, isChair && game.debateResolved && /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", marginBottom: 10 } }, /* @__PURE__ */ React.createElement("button", { className: "btn lg gold", onClick: () => actChair({ t: "toCardplay" }) }, "Move to Card Play →")), /* @__PURE__ */ React.createElement("div", { className: "states-slot" }, /* @__PURE__ */ React.createElement(StatesOverview, { game, myId: viewer })), curtainFor ? /* @__PURE__ */ React.createElement("div", { className: "card-panel curtain" }, /* @__PURE__ */ React.createElement("h3", null, "Pass the Device"), /* @__PURE__ */ React.createElement("p", { style: { opacity: 0.8 } }, "It's ", curtainFor.name, "'s Debate turn. Your hand stays private: hand the device over, then reveal."), /* @__PURE__ */ React.createElement("button", { className: "btn gold lg", onClick: () => setReveal(`${game.round}:db:${curtainFor.id}`) }, "I am ", curtainFor.name, " — Show My Screen")) : /* @__PURE__ */ React.createElement(DebatePanel, { game, myId: viewer, act }), isChair && game.debateResolved && /* @__PURE__ */ React.createElement("div", { style: { textAlign: "right" } }, /* @__PURE__ */ React.createElement("button", { className: "btn lg gold", onClick: () => actChair({ t: "toCardplay" }) }, "Move to Card Play →")), isChair && !game.debateResolved && /* @__PURE__ */ React.createElement("p", { style: { opacity: 0.7, textAlign: "right" } }, "Waiting for this round's Debate turn order to finish…"), !isChair && /* @__PURE__ */ React.createElement("p", { style: { opacity: 0.7 } }, "Waiting for the Chair to open Card Play…"));
      }
      if (stage === "cardplay") {
        if (mode === "pass") {
          if (viewer) return /* @__PURE__ */ React.createElement("div", { className: "wrap round" }, top, /* @__PURE__ */ React.createElement(CardPlayPanel, { key: `${game.round}-${viewer}`, game, myId: viewer, act: (a) => {
            act(a, viewer);
            if (a.t === "submit") setReveal(null);
          } }));
          if (pendingPass.length) return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(PassScreen, { pending: pendingPass, onReveal: (id) => setReveal(`${game.round}:cp:${id}`), label: "Your hand and plays stay face-down until everyone has submitted." }), /* @__PURE__ */ React.createElement("div", { className: "wrap round", style: { paddingTop: 0 } }, top));
          return /* @__PURE__ */ React.createElement("div", { className: "wrap round" }, top, /* @__PURE__ */ React.createElement("div", { className: "card-panel" }, "Waiting on CPU candidates to play…"));
        }
        return /* @__PURE__ */ React.createElement("div", { className: "wrap round" }, top, /* @__PURE__ */ React.createElement(CardPlayPanel, { key: `${game.round}-${viewer}`, game, myId: viewer, act }));
      }
      return /* @__PURE__ */ React.createElement("div", { className: "wrap round" }, top, /* @__PURE__ */ React.createElement(ResultsPanel, { game, myId: viewer, isHost: isChair, act, actChair, localMode: mode !== "online" }));
    };
    return /* @__PURE__ */ React.createElement("div", { className: "soo" }, /* @__PURE__ */ React.createElement("style", null, FONT_STYLE + SHELF_CSS), screen !== "game" ? /* @__PURE__ */ React.createElement("div", { className: "masthead" }, inShelf() && /* @__PURE__ */ React.createElement("a", { className: "shelf-back", href: "../../index.html" }, "‹ Shelf"), /* @__PURE__ */ React.createElement(OnionMark, null), /* @__PURE__ */ React.createElement("h1", null, "State of the Onion"), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "A campaign of vegetables, votes, and vicious debate"), /* @__PURE__ */ React.createElement("div", { className: "mh-tools row" }, /* @__PURE__ */ React.createElement("button", { className: "btn sm outline", style: { color: "#fff", borderColor: "#fff" }, onClick: () => setShowHelp(true) }, "How to Play"))) : /* @__PURE__ */ React.createElement("div", { className: "masthead compact" }, inShelf() && /* @__PURE__ */ React.createElement("a", { className: "shelf-back", href: "../../index.html" }, "‹ Shelf"), /* @__PURE__ */ React.createElement("h1", null, "State of the Onion"), game && game.phase !== "end" && /* @__PURE__ */ React.createElement("span", { className: "round-pill" }, "Round ", game.round, "/5")), /* @__PURE__ */ React.createElement(HowToPlayModal, { open: showHelp, onClose: () => setShowHelp(false) }), screen === "game" && game && /* @__PURE__ */ React.createElement("div", { className: "soo-bar" }, /* @__PURE__ */ React.createElement("button", { className: "tbtn pause", onClick: pause, "aria-label": "Pause", title: "Pause" }, "⏸"), /* @__PURE__ */ React.createElement("div", { className: `msg ${barText.cls}`, "aria-live": "polite" }, barText.text), showSkip && /* @__PURE__ */ React.createElement("button", { className: "tbtn txt", onClick: skipBeats }, "Skip"), /* @__PURE__ */ React.createElement("button", { className: "tbtn txt", onClick: () => setMenu(true), "aria-label": "Menu" }, "Menu")), /* @__PURE__ */ React.createElement(
      StartScreen,
      {
        hidden: screen !== "start",
        name,
        setName,
        tab,
        setTab,
        contRef,
        onLocal: startLocal,
        onCreate: createRoom,
        onJoin: joinRoom,
        doc,
        roomEdit,
        onBegin: beginOnline,
        onLeaveLobby: leaveLobby,
        onSim: () => setScreen("sim"),
        introOpen,
        setIntroOpen,
        busy,
        err
      }
    ), screen === "sim" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(SimPanel, null), /* @__PURE__ */ React.createElement("div", { className: "wrap", style: { paddingTop: 0 } }, /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: () => setScreen("start") }, "‹ Back"))), screen === "game" && game && roundBody(), screen === "game" && game && /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "log" }, (game.log || []).slice(-8).map((l, i) => /* @__PURE__ */ React.createElement("div", { key: i }, "› ", l)))), menu && /* @__PURE__ */ React.createElement(Sheet, { onClose: () => setMenu(false) }, /* @__PURE__ */ React.createElement("h2", null, "Menu"), /* @__PURE__ */ React.createElement("div", { className: "stack" }, /* @__PURE__ */ React.createElement("button", { className: "btn gold", onClick: () => {
      setMenu(false);
      setShowHelp(true);
    } }, "How to Play"), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: pause }, "⏸ Pause"), /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: toggleFast }, "Fast bots: ", fast ? "On" : "Off"), /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: toggleSound }, "Sound: ", sound ? "On" : "Off"), mode === "online" ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: () => {
      setMenu(false);
      leaveForNow();
    } }, "Leave for now"), /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: () => {
      setMenu(false);
      leaveForGood();
    } }, "Leave for good")) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: () => {
      setMenu(false);
      saveAndQuit();
    } }, "Save and quit"), /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: () => {
      setMenu(false);
      endGame();
    } }, "End this game")), /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: () => setMenu(false) }, "Close")), /* @__PURE__ */ React.createElement("p", { className: "credit" }, "A game by Andy Mattick")), confirm && /* @__PURE__ */ React.createElement(Sheet, { onClose: () => setConfirm(null) }, /* @__PURE__ */ React.createElement("h2", null, confirm.title), /* @__PURE__ */ React.createElement("p", null, confirm.text), /* @__PURE__ */ React.createElement("div", { className: "stack" }, /* @__PURE__ */ React.createElement("button", { className: "btn gold", onClick: () => {
      const f = confirm.onYes;
      setConfirm(null);
      f();
    } }, confirm.yes), /* @__PURE__ */ React.createElement("button", { className: "btn outline", onClick: () => setConfirm(null) }, confirm.no))));
  }
  (function mount() {
    const el = document.getElementById("app");
    const root = ReactDOM.createRoot(el);
    ReactDOM.flushSync(() => root.render(/* @__PURE__ */ React.createElement(App, null)));
    window.__soo = Object.assign(window.__soo || {}, { O, B, version: 1 });
  })();
})();
