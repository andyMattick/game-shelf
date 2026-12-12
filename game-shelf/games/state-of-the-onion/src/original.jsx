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

/* ---------------- UI PRIMITIVES ---------------- */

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
                <div style={{ flex: "1 1 240px", fontSize: 13 }}>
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
    <div className="hand-card" data-sid={state.id} style={{ "--card-color": `var(--${state.color})`, width: "100%", minHeight: 0, outline: assignedCard ? "4px solid #2f7d4f" : "none", outlineOffset: 2 }}>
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

function DebatePanel({ game, myId, act }) {
  const me = game.players.find((p) => p.id === myId);
  const def = DEBATE_MAP[game.debateActionId];
  const order = debateOrder(game);
  const turnPlayer = order[game.debateTurnIdx];
  const isMyTurn = !game.debateResolved && turnPlayer?.id === myId;
  const ballotCard = game.debateBallotCard;
  // shelf port: the Cold Snap's frozen region can't be targeted (the event card says so)
  const eligible = eligibleStates(game).filter((s) => !O.frozen(game, s));
  const eligibleIdx = eligible.map((s) => game.states.indexOf(s));
  const targetable = game.states.map((s, i) => i).filter((i) => !O.frozen(game, game.states[i]));

  const [stateIdx, setStateIdx] = useState(eligibleIdx[0] ?? targetable[0] ?? 0);
  const [otherStateIdx, setOtherStateIdx] = useState(eligibleIdx[1] ?? eligibleIdx[0] ?? 0);
  const [color, setColor] = useState("");
  const drawnReplacement = game.redraw && game.redraw.playerId === myId ? game.redraw.card : null;

  const availableLockoutColors = COLORS.filter((c) => !(game.lockedOutColors || []).includes(c));
  const noValidTargets = def?.needsEligible && eligible.length === 0;
  const noValidSwapPair = def?.needsTwoStates && eligible.length < 2;
  const noValidColors = def?.needsColor && availableLockoutColors.length === 0;

  const primaryState = def?.needsTwoStates || def?.needsEligible ? game.states[stateIdx] : (def?.needsState ? game.states[stateIdx] : null);
  const swapPartner = def?.needsTwoStates ? game.states[otherStateIdx] : null;
  const cost = !me ? 0
    : def?.needsTwoStates ? Math.max(O.debateCost(game, me, primaryState), O.debateCost(game, me, swapPartner))
    : O.debateCost(game, me, primaryState);

  const draw = () => act({ t: "redrawDraw", stateIdx });
  const finalizeRedraw = (swapIn) => act({ t: "redrawDecide", swap: swapIn });
  const useIt = () => act({ t: "debateAct", stateIdx, otherStateIdx, color });
  const pass = () => act({ t: "debatePass" });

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
  if (!def) return null;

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
        <p>Waiting on <b>{turnPlayer?.name}</b>{game.redraw ? " (looking at a replacement card)" : ""}…</p>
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
              <label>State: <select className="input" style={{ width: 200 }} value={stateIdx} disabled={!!drawnReplacement} onChange={(e) => setStateIdx(Number(e.target.value))}>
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
                {targetable.map((i) => <option key={game.states[i].id} value={i}>{game.states[i].region}</option>)}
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
              <button className="btn lg" disabled={noValidTargets || noValidSwapPair || noValidColors || me.tokens < cost || (def.id === "lockout" && !color)} onClick={useIt}>Use It ({cost} token{cost === 1 ? "" : "s"})</button>
              <button className="btn lg outline" onClick={pass}>Pass</button>
            </div>
          )}
          {def.id !== "redraw" && me.tokens < cost && <p className="why-not" style={{ fontSize: 13, color: "#a6362c", marginTop: 6 }}>{whyNot(me.tokens, cost)}</p>}
          {def.id === "lockout" && !color && !noValidColors && <p className="why-not" style={{ fontSize: 13, opacity: 0.8, marginTop: 6 }}>Pick a color to lock out first.</p>}
          {def.id === "redraw" && !drawnReplacement && (
            <div className="row">
              <button className="btn lg outline" onClick={pass}>Pass</button>
            </div>
          )}
        </div>
      )}
      {me && <>
      <div className="divider" />
      <h4 style={{ margin: "4px 0" }}>Your Hand</h4>
      <p style={{ fontSize: 11, opacity: 0.7, marginTop: -2, marginBottom: 6 }}>Worth checking before Debate wraps — see if any of these are worth saving for Card Play instead.</p>
      <HandGrid ids={me.hand} />
      </>}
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

function CardPlayPanel({ game, myId, act }) {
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
  // shelf port, phones: the States and your hand are two tabs, so your cards are one tap away (not 4,000 px down)
  const [phoneTab, setPhoneTab] = useState("states");
  const narrow = () => typeof window !== "undefined" && (window.innerWidth <= 820 || window.innerHeight <= 500);
  const toTab = (t) => { if (narrow()) { setPhoneTab(t); const el = document.querySelector(".cp-switch"); if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" }); } };
  const focusState = (stateId) => { toTab("cards"); setFocusStateId((prev) => (prev === stateId && focusIssueIdx === null ? null : stateId)); setFocusIssueIdx(null); setFocusCardId(null); };
  const focusIssue = (stateId, idx) => {
    toTab("cards");
    setFocusCardId(null);
    if (focusStateId === stateId && focusIssueIdx === idx) { setFocusStateId(null); setFocusIssueIdx(null); return; }
    setFocusStateId(stateId);
    setFocusIssueIdx(idx);
  };
  const focusCard = (cardId) => {
    toTab("states");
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
    const handler = (e) => { if (narrow()) setPhoneTab("states"); setFocusStateId(e.detail); setFocusIssueIdx(null); setFocusCardId(null); };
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
    me.hand.forEach((cid) => { if (assign[cid]) plays[cid] = assign[cid]; });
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
          <div className="cp-switch" role="tablist">
            <button role="tab" aria-selected={phoneTab === "states"} onClick={() => setPhoneTab("states")}>The 5 States</button>
            <button role="tab" aria-selected={phoneTab === "cards"} onClick={() => setPhoneTab("cards")}>My cards ({playedCount}/{me.hand.length} placed)</button>
          </div>
          <div className="cardplay-columns">
            <div className={`cardplay-states ${phoneTab !== "states" ? "phone-off" : ""}`}>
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
            <div className={`cardplay-hand ${phoneTab !== "cards" ? "phone-off" : ""}`}>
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
                        <select className="input" style={{ width: 190 }} value={assign[id] || ""} onChange={(e) => { setAssign({ ...assign, [id]: e.target.value }); if (e.target.value) clearFocus(); }}>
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

function ResultsPanel({ game, myId, isHost, act, actChair, localMode }) {
  const resolutions = resolveRound(game);
  const ranking = [...game.players].sort((a, b) => b.personalVotes - a.personalVotes);
  const turnIdx = game.tokenTurnIdx || 0;
  const turnPlayer = ranking[turnIdx];
  const [issueIdx, setIssueIdx] = useState(0);
  const [dir, setDir] = useState(1);
  const [stateSel, setStateSel] = useState(game.states[0]?.id);
  // shelf port: the last roll and the withdraw summary are in the game now, so every screen sees them
  const lastRoll = game.withdrawn && game.withdrawn.playerId === turnPlayer?.id
    ? { withdrawn: true, region: game.withdrawn.region, lostVotes: game.withdrawn.lostVotes }
    : game.lastRoll && game.lastRoll.playerId === turnPlayer?.id ? game.lastRoll : null;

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
  const myCost = O.nudgeCost(game, myLevel); // Term Limits Scare doubles it // single source of truth — the button charges turnPlayer, so the displayed cost must read from the same place

  return (
    <div className="card-panel">
      <h3>Results — Round {game.round}</h3>
      {!allDone && turnPlayer && !turnPlayer.isBot && (localMode || myId === turnPlayer.id) && !game.pendingCatch && (
        <div style={{ textAlign: "center", marginBottom: 10 }}>
          <button className="btn lg outline" onClick={passTurn}>Pass (done for the round)</button>
          {game.states.some((s) => s.plays[turnPlayer.id]) && <div style={{ marginTop: 8 }}><button className="btn gold" onClick={() => document.getElementById("nudge-phase")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Nudge a play ↓</button></div>}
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
      <h3 id="nudge-phase" style={{ scrollMarginTop: 72 }}>Token Nudge Phase</h3>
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
                    <button className="btn lg" disabled={turnPlayer.tokens < O.nudgeCost(game, game.pendingCatch.level + 1)} onClick={doubleDown}>Double Down — pay {O.nudgeCost(game, game.pendingCatch.level + 1)}, roll again</button>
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
                    <button className="btn lg" disabled={turnPlayer.tokens < myCost} onClick={spend}>Nudge — pay {myCost}, roll for fraud</button>
                    <button className="btn lg outline" onClick={passTurn}>Pass (done for the round)</button>
                  </div>
                  {turnPlayer.tokens < myCost && <p className="why-not" style={{ fontSize: 13, color: "#a6362c", margin: "6px 0 0" }}>{whyNot(turnPlayer.tokens, myCost)} Win States to earn tokens.</p>}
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
          const reached = r < game.round || (r === game.round && game.phase !== "round"); // shelf port: the round being played is not a deadlock yet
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
              const reached = r < game.round || (r === game.round && game.phase !== "round"); // shelf port: the round being played is not a deadlock yet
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

function ConsolidationScreen({ game, isHost, actChair }) {
  const label = "Consolidation Checkpoint (after Round 1)";
  const alreadyRun = game.consolidation1Done;
  const lc = game.lastConsolidation;

  const proceed = () => actChair({ t: "proceed" });
  const runStandard = () => actChair({ t: "consolidate" });

  return (
    <div className="wrap round">
      <div className="standings-slot"><StandingsPanel game={game} /></div>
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

function EndScreen({ game, children }) {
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
      {children}
      <RegionRewardTable game={game} />
    </div>
  );
}
