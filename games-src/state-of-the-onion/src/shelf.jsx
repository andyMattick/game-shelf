
/* ================================================================
   SHELF: start screen, local setup, online lobby, the round view,
   the status bar, the menu, and the App that ties them together.
   ================================================================ */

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
  .soo .cp-switch { display: flex; position: sticky; top: 106px; z-index: 40; margin: 0 -4px 12px; border: 2px solid var(--ink); border-radius: 4px; overflow: hidden; box-shadow: 0 3px 0 rgba(36,31,26,.15); }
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
/* Why? and the choices that say what they do */
.soo .whyb { flex: none; min-width: 52px; min-height: 44px; padding: 0 8px; border: 2px solid var(--ink); border-radius: 22px; background: #fff3cf; color: var(--ink); font: 700 14px 'Plex Serif', Georgia, serif; cursor: pointer; }
.soo .why-row { display: flex; align-items: center; gap: 8px; }
.soo .why-row > :first-child { flex: 1; min-width: 0; }
.soo .event { background: var(--navy); color: #fff; }
.soo .event p { font-size: 14px; margin: 6px 0 0; line-height: 1.35; }
.soo .event .for-you { color: #ffe3a1; }
.soo .event .help { border-top: 1px dashed rgba(255,255,255,.4); margin-top: 8px; padding-top: 6px; }
.soo .topbar { position: sticky; top: 0; z-index: 60; }
.soo .topbar .soo-bar { position: static; }
.soo .you-strip { display: flex; align-items: center; gap: 9px; width: 100%; height: 44px; box-sizing: border-box; padding: 0 10px; border: 0; border-bottom: 2px solid var(--ink); background: var(--gold); color: var(--ink); font: 15px 'Plex Serif', Georgia, serif; text-align: left; cursor: pointer; white-space: nowrap; }
.soo .you-strip .swatch { flex: none; width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--ink); }
.soo .you-strip .yp { font-weight: 700; }
.soo .you-strip .yr { flex: 1; min-width: 0; font-size: 13px; line-height: 1.15; white-space: normal; max-height: 32px; overflow: hidden; }
@media (max-width: 380px) { .soo .you-strip { gap: 6px; padding: 0 7px; font-size: 14px; } .soo .you-strip .yr { font-size: 12px; } }
.soo .you-strip u { font-weight: 700; font-size: 14px; }
.soo .opts { width: 100%; margin-top: 8px; }
.soo .optrow { display: flex; align-items: center; gap: 6px; }
.soo .optrow > .opt { flex: 1; min-width: 0; }
.soo .opt { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 48px; box-sizing: border-box; margin: 3px 0; padding: 6px 10px; border: 2px solid var(--ink); border-radius: 5px; background: #fff; color: var(--ink); font: 15px/1.25 'Plex Serif', Georgia, serif; text-align: left; cursor: pointer; }
.soo .opt > span:first-child { flex: 1; min-width: 0; }
.soo .opt small { display: block; font-size: 13px; opacity: .85; }
.soo .opt .opt-r { flex: none; font: 700 18px 'JetBrains Mono', monospace; text-align: right; }
.soo .opt .opt-r i { font: 12px 'Plex Serif', Georgia, serif; opacity: .8; }
.soo .opt.k0 { border-left: 8px solid #2f7d4f; } .soo .opt.k1 { border-left: 8px solid var(--gold); } .soo .opt.k2 { border-left: 8px solid #a6362c; }
.soo .opt.on { background: #2f7d4f; color: #fff; } .soo .opt.on small { opacity: 1; }
.soo .opt:disabled { opacity: .55; cursor: not-allowed; }
.soo .opt.pass { background: #f4ecd8; }
.soo .plan { display: flex; align-items: center; gap: 10px; margin: 6px 0 10px; } .soo .plan p { flex: 1; font-size: 15px; line-height: 1.3; margin: 0; font-weight: 700; } .soo .plan .btn { flex: none; padding: 10px 14px; font-size: 17px; }
.soo .recap { font-size: 15px; font-weight: 700; margin: 0 0 10px; }
.soo .more { margin: 8px 0; } .soo .more summary { min-height: 44px; display: flex; align-items: center; font-weight: 700; font-size: 14px; color: var(--navy); text-decoration: underline; cursor: pointer; } .soo .more p { font-size: 14px; margin: 4px 0 8px; }
.soo .pick { display: block; font-size: 14px; margin-bottom: 6px; }
.soo .myres { background: #f4ecd8; border: 2px solid var(--ink); border-radius: 5px; padding: 8px 10px; margin: 8px 0; }
.soo .myres p { font-size: 14px; line-height: 1.35; margin: 2px 0; } .soo .myres .big { font-size: 17px; font-weight: 700; }
.soo .resrow { border-top: 1px dashed var(--ink); margin-top: 6px; padding-top: 4px; } .soo .resrow b { font-size: 15px; } .soo .resrow .rv { font: 700 18px 'JetBrains Mono', monospace; } .soo .resrow .who { opacity: .8; }
.soo .nudge { border: 3px solid var(--gold); border-radius: 6px; padding: 10px; margin: 10px 0; background: #fff8e3; } .soo .nudge.bad { border-color: #a6362c; background: #f6d9d5; }
.soo .nudge h3 { margin: 0; } .soo .nudge p { font-size: 14px; margin: 4px 0; } .soo .nudge .safe { color: #22633c; font-weight: 700; } .soo .nudge .pass { width: 100%; margin-top: 6px; }
.soo .ladder .rung { border-left: 4px solid var(--gold); padding: 0 0 2px 10px; margin-bottom: 12px; } .soo .ladder h4 { margin: 0; font-size: 14px; color: var(--navy); } .soo .ladder p { margin: 2px 0 0; font-size: 17px; line-height: 1.35; }
.soo .focus-note { font-size: 14px; margin: 4px 0; }
/* touch: every tap target at least 44 px, small print a little bigger */
@media (pointer: coarse) {
  .soo .btn { min-height: 44px; }
  .soo .hand-card .btn.sm { min-height: 44px; }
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

const inShelf = () => { try { return /\/games\//.test(location.pathname); } catch (e) { return false; } };
const store = {
  get(k, d) { try { const v = localStorage.getItem("soo:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("soo:" + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
};
const profile = {
  name() { try { const p = JSON.parse(localStorage.getItem("arcade:profile") || "null"); return (p && p.name) || ""; } catch (e) { return ""; } },
  setName(n) { try { const p = JSON.parse(localStorage.getItem("arcade:profile") || "null") || {}; p.name = n; localStorage.setItem("arcade:profile", JSON.stringify(p)); } catch (e) { /* ignore */ } },
};
const Net = window.GameNet;
const Saves = window.GameSave || { saveLocal() {}, loadLocal() { return null; }, clearLocal() {}, flush() {}, rememberRoom() {}, forgetRoom() {}, mountContinue() { return null; }, wantsResume() { return false; }, pauseSheet() { return { close() {} }; }, closePause() {}, isPausedOpen() { return false; } };
const adapter = Net.detect();
const ME = Net.clientId(adapter.kind === "local");
const isBotId = (id) => /^bot-/.test(String(id));
// "your turn" alerts: the people (not bots) the online game is waiting on
Saves.tick = false; // the status bar is this game's status line; the kit's pill would sit on it
Saves.whoMoves = (doc) => (doc && doc.game ? O.waiting(doc.game).filter((id) => !isBotId(id)) : []);

// phone sound: start the audio on the first touch, and keep playing with the iPhone's silent switch on
let audioUnlocked = false;
function unlockAudio() {
  if (audioUnlocked) return; audioUnlocked = true;
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* older Safari */ }
  try { getAudioCtx(); } catch (e) { /* no audio */ }
}
if (typeof window !== "undefined") window.addEventListener("pointerdown", unlockAudio, { once: true, capture: true });

function OnionMark({ size = 46 }) {
  // a small inked onion for the masthead: layered bulb, sprout, and a ballot rosette
  return (
    <svg className="mh-onion" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 6 C30 12 27 15 24 18" stroke="#9bbf6a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M32 6 C34 12 38 14 41 16" stroke="#7da34c" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M32 16 C16 22 10 36 16 47 C21 56 43 56 48 47 C54 36 48 22 32 16 Z" fill="#c8a2c8" stroke="#ece3cd" strokeWidth="2.5" />
      <path d="M32 18 C24 26 22 38 26 52" stroke="#ece3cd" strokeWidth="1.6" fill="none" opacity=".8" />
      <path d="M32 18 C40 26 42 38 38 52" stroke="#ece3cd" strokeWidth="1.6" fill="none" opacity=".8" />
      <path d="M32 18 L32 53" stroke="#ece3cd" strokeWidth="1.4" opacity=".6" />
      <path d="M26 54 L24 60 M32 55 L32 61 M38 54 L40 60" stroke="#ece3cd" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}


// The election-night front page (the end screen's showpiece): a vintage "Extra!" broadsheet with the winner at the podium.
const PARTY_HEX = { RED: "#a6362c", BLUE: "#3d7fc4", GREEN: "#47643a", BLACK: "#2a2a2a", YELLOW: "#c9922c" };
const ORD = ["1st", "2nd", "3rd", "4th", "5th"];
function Candidate({ color, x, y, s = 1 }) {
  const c = PARTY_HEX[color] || "#8a6aa8";
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      {/* sprout */}
      <path d="M0 -62 C-4 -74 -12 -80 -20 -82" stroke="#5f8a3a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M0 -62 C4 -76 14 -80 22 -78" stroke="#7da34c" strokeWidth="5" fill="none" strokeLinecap="round" />
      {/* bulb, inked, with layer lines */}
      <path d="M0 -64 C-34 -50 -44 -14 -30 8 C-20 22 20 22 30 8 C44 -14 34 -50 0 -64 Z" fill="#e9d3e6" stroke="#241f1a" strokeWidth="3" />
      <path d="M0 -60 C-18 -44 -22 -14 -12 16" stroke="#b98fb4" strokeWidth="2" fill="none" />
      <path d="M0 -60 C18 -44 22 -14 12 16" stroke="#b98fb4" strokeWidth="2" fill="none" />
      {/* face */}
      <circle cx="-11" cy="-22" r="3.4" fill="#241f1a" /><circle cx="11" cy="-22" r="3.4" fill="#241f1a" />
      <path d="M-12 -10 Q0 0 12 -10" stroke="#241f1a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="-19" cy="-12" r="4" fill="#e7a3a3" opacity=".7" /><circle cx="19" cy="-12" r="4" fill="#e7a3a3" opacity=".7" />
      {/* party sash and rosette */}
      <path d="M-31 6 L27 -16 L31 -5 L-26 17 Z" fill={c} stroke="#241f1a" strokeWidth="2.5" />
      <path d="M14 4 L10 20 L16 15 L21 21 L22 5" fill={c} stroke="#241f1a" strokeWidth="2" />
      <circle cx="18" cy="-3" r="8" fill="#b8892b" stroke="#241f1a" strokeWidth="2.5" />
      {/* waving arm */}
      <path d="M30 -10 C42 -18 46 -34 44 -46" stroke="#241f1a" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="44" cy="-49" r="5" fill="#e9d3e6" stroke="#241f1a" strokeWidth="2.5" />
    </g>
  );
}
function FrontPage({ game, viewerId }) {
  const r = game.results;
  const pres = r.cabinet[0];
  const winC = r.winnerColor;
  const me = game.players.find((p) => p.id === viewerId);
  const myPlace = me ? r.coalitionBoard.findIndex(([k]) => k === me.coalition) : -1;
  const won = me && me.coalition === winC;
  const head = (r.soloWinner ? `${pres.name} takes the patch` : `${PARTY_NAMES[winC].replace(/^The /, "")} wins`).toUpperCase();
  const sub = !me ? `${pres.name} sworn in as President` : won ? (pres.id === me.id ? "You are the President!" : `You're in the Cabinet: ${r.cabinet.find((m) => m.id === me.id)?.role}`) : `You finished ${ORD[myPlace] || "in the race"} — a fine campaign`;
  const conf = [];
  for (let i = 0; i < 46; i++) { const a = (i * 137.5) % 360, d = 30 + ((i * 53) % 120); conf.push({ x: 160 + Math.cos(a) * d * 1.3, y: 96 + Math.sin(a) * d * 0.55 - 10, c: PARTY_HEX[COLORS[i % 5]], rot: (i * 47) % 180, w: 3 + (i % 3) }); }
  return (
    <div className="frontpage">
      <div className="fp-top"><span>Vol. V · Final Edition</span><span>Five cents</span></div>
      <div className="fp-mast">The Daily Bulb</div>
      <div className="fp-rule"><span>All the news that's fit to sprout</span></div>
      <div className="fp-extra">EXTRA! ELECTION CALLED</div>
      <h2 className="fp-head" style={{ color: PARTY_HEX[winC] }}>{head}</h2>
      <div className="fp-cols">
        <figure className="fp-photo">
          <svg viewBox="0 0 320 210" role="img" aria-label={`${pres.name} waving from the podium`}>
            <defs>
              <pattern id="fpDots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.1" fill="#241f1a" opacity=".16" /></pattern>
            </defs>
            <rect width="320" height="210" fill="#efe6cf" />
            <rect width="320" height="210" fill="url(#fpDots)" />
            {/* spotlight */}
            <path d="M160 0 L70 210 L250 210 Z" fill="#fff8e1" opacity=".7" />
            {/* bunting */}
            <path d="M0 14 Q80 40 160 18 Q240 40 320 14" stroke="#241f1a" strokeWidth="1.5" fill="none" />
            {Array.from({ length: 12 }, (_, i) => { const x = 8 + i * 27; const y = 18 + Math.sin((i / 11) * Math.PI * 2) * 6 + (i % 6 === 3 ? 6 : 0); return <path key={i} d={`M${x} ${y} l12 4 l-6 14 z`} fill={PARTY_HEX[COLORS[i % 5]]} stroke="#241f1a" strokeWidth="1" />; })}
            {conf.map((p, i) => <rect key={i} x={p.x} y={p.y} width={p.w} height={p.w * 1.8} fill={p.c} transform={`rotate(${p.rot} ${p.x} ${p.y})`} opacity=".85" />)}
            <Candidate color={winC} x={160} y={106} s={1.0} />
            {/* podium */}
            <path d="M104 140 L216 140 L206 210 L114 210 Z" fill={PARTY_HEX[winC]} stroke="#241f1a" strokeWidth="3" />
            <rect x="98" y="132" width="124" height="12" fill="#6b4d2a" stroke="#241f1a" strokeWidth="3" />
            <circle cx="160" cy="174" r="17" fill="#f4ecd8" stroke="#241f1a" strokeWidth="2.5" />
            <text x="160" y="180" textAnchor="middle" fontFamily="Anton, sans-serif" fontSize="15" fill="#241f1a">VOTE</text>
            {/* microphone */}
            <path d="M150 132 L144 118" stroke="#241f1a" strokeWidth="2.5" /><circle cx="143" cy="115" r="4" fill="#241f1a" />
            <rect x="1.5" y="1.5" width="317" height="207" fill="none" stroke="#241f1a" strokeWidth="3" />
          </svg>
          <figcaption>{pres.name} greets supporters in the Onion Patch. {r.cabinet.length > 1 ? `Cabinet: ${r.cabinet.slice(1).map((m) => m.name).join(", ")}.` : "Never merged with anyone all game."}</figcaption>
        </figure>
        <div className="fp-story">
          <p className="fp-sub">{sub}</p>
          {r.coalitionBoard.slice(0, 5).map(([c, d], i) => (
            <div key={c} className="fp-row"><span className="fp-n">{i + 1}</span><span className="fp-sw" style={{ background: PARTY_HEX[c] }} /><b>{c}</b><span className="fp-v">{d.finalTotal}v</span></div>
          ))}
          {me && <div className="why-row"><p className="fp-final">{T.final(game, me.id)}</p><Why a={{ topic: "final" }} label="the result" /></div>}
          <p className="fp-small">Full returns, the Cabinet and the regional bonuses are below.</p>
        </div>
      </div>
    </div>
  );
}

function Sheet({ children, onClose }) {
  return (
    <div className="soo-sheet-bg" onClick={onClose}>
      <div className="soo-sheet soo" style={{ minHeight: 0 }} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

// Game Mode and Debate Phase, as in the original LocalSetup and Lobby
function GameOptions({ gameMode, setGameMode, debateOn, setDebateOn, disabled, note }) {
  return (
    <>
      <h3 style={{ fontSize: 16, marginBottom: 6 }}>Game Mode</h3>
      <div className="seg">
        <button className={`btn sm ${gameMode === "coalition" ? "gold" : "outline"}`} disabled={disabled} onClick={() => setGameMode("coalition")}>Coalition — merge after Round 1</button>
        <button className={`btn sm ${gameMode === "chaos" ? "gold" : "outline"}`} disabled={disabled} onClick={() => setGameMode("chaos")}>Chaos — 5 independents, no merge, ever</button>
      </div>
      <p style={{ fontSize: 13, opacity: 0.75, marginTop: 0, marginBottom: 12 }}>{gameMode === "chaos" ? "Everyone stays their own campaign the whole game — no Consolidation checkpoint, no minority catch-up." : "Last place rolls up after Round 1; the resulting minority factions get an ongoing catch-up bonus."}{note}</p>
      <h3 style={{ fontSize: 16, marginBottom: 6 }}>Debate Phase</h3>
      <div className="seg">
        <button className={`btn sm ${debateOn ? "gold" : "outline"}`} disabled={disabled} onClick={() => setDebateOn(true)}>Debate On</button>
        <button className={`btn sm ${!debateOn ? "gold" : "outline"}`} disabled={disabled} onClick={() => setDebateOn(false)}>Debate Off</button>
      </div>
      <p style={{ fontSize: 13, opacity: 0.75, marginTop: 0, marginBottom: 12 }}>{debateOn ? "Rounds 2-5 open with a Debate phase before Card Play." : "Every round skips straight to Card Play — no Debate deck, no rank-based token costs."}{note}</p>
    </>
  );
}

// The original LocalSetup, split into the shelf's two local modes. Bot personalities stay secret until the end.
function LocalSetup({ kind, you, onStart }) {
  const [gameMode, setGameMode] = useState(store.get("gameMode", "coalition"));
  const [debateOn, setDebateOn] = useState(store.get("debateOn", true));
  const [seats, setSeats] = useState(() => store.get("passSeats", null) || [
    { type: "human", name: "" },
    { type: "bot", name: BOT_NAMES[1] },
    { type: "bot", name: BOT_NAMES[2] },
    { type: "bot", name: BOT_NAMES[3] },
  ]);
  const updateSeat = (i, patch) => setSeats(seats.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  const start = () => {
    store.set("gameMode", gameMode); store.set("debateOn", debateOn);
    const bots = kind === "bots" ? [0, 1, 2, 3].map((i) => ({ type: "bot", name: BOT_NAMES[i] })) : seats;
    if (kind === "pass") store.set("passSeats", seats);
    let b = 0;
    const players = [
      { id: ME, name: you.trim() || "You", isBot: false },
      ...bots.map((s, i) => (s.type === "bot"
        ? { id: "bot-" + i, name: BOT_NAMES[i + (kind === "bots" ? 0 : 1)] || `CPU ${i + 2}`, isBot: true }
        : { id: "p" + (i + 2), name: (s.name || "").trim() || `Player ${i + 2}`, isBot: false })),
    ];
    // bots keep distinct names from the original cast
    const used = new Set();
    players.forEach((p) => { if (!p.isBot) return; let n = p.name; if (used.has(n)) n = BOT_NAMES.find((x) => !used.has(x)) || `CPU ${++b}`; used.add(n); p.name = n; });
    onStart(players, gameMode === "chaos", !debateOn, kind);
  };
  return (
    <div>
      <GameOptions gameMode={gameMode} setGameMode={setGameMode} debateOn={debateOn} setDebateOn={setDebateOn} />
      {kind === "bots" ? (
        <>
          <h3 style={{ fontSize: 16, marginBottom: 4 }}>Your rivals</h3>
          <div className="opp">{BOT_NAMES.slice(0, 4).map((n) => <span key={n}><Pin color="GREEN">🤖</Pin>{n}</span>)}</div>
          <p style={{ fontSize: 13, opacity: 0.75, marginTop: -4 }}>Four CPU candidates, each with a campaign style of its own. You'll find out who was who when the election is called.</p>
        </>
      ) : (
        <>
          <h3 style={{ fontSize: 16, marginBottom: 4 }}>Seats</h3>
          <p style={{ fontSize: 13, opacity: 0.8, marginTop: 0 }}>One device, five seats. Mix CPU bots and local humans however you like. You're Seat 1.</p>
          {seats.map((s, i) => (
            <div className="seat-row" key={i}>
              <span>Seat {i + 2}:</span>
              <select className="input" style={{ width: 150 }} value={s.type} onChange={(e) => updateSeat(i, { type: e.target.value })} aria-label={`Seat ${i + 2}`}>
                <option value="bot">CPU Bot</option>
                <option value="human">Local Human</option>
              </select>
              {s.type === "human" ? (
                <input className="input" style={{ width: 160, flex: "1 1 140px" }} placeholder={`Player ${i + 2} name`} maxLength={16} value={s.name} onChange={(e) => updateSeat(i, { name: e.target.value })} />
              ) : (
                <span style={{ fontStyle: "italic", opacity: 0.8 }}>{BOT_NAMES[i + 1]}</span>
              )}
            </div>
          ))}
        </>
      )}
      <div className="divider" />
      <button className="btn gold lg" style={{ width: "100%" }} onClick={start}>Deal Hands &amp; Start</button>
    </div>
  );
}

// The original Lobby, on a shelf room document ({ seats, host, opts })
function Lobby({ doc, onEdit, onBegin, onLeave }) {
  const isHost = doc.host === ME;
  const seatsList = doc.seats || [];
  const slots = [...seatsList, ...Array(Math.max(0, 5 - seatsList.length)).fill(null)];
  const openSeats = 5 - seatsList.length;
  const opts = doc.opts || {};
  const gameMode = opts.gameMode || "coalition";
  const debateOn = opts.debateOn !== false;
  const setOpt = (k, v) => onEdit((d) => { if (d.host !== ME || d.status !== "lobby") return false; d.opts = { ...(d.opts || {}), [k]: v }; });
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
  const removeSeat = (cid) => onEdit((d) => { if (d.host !== ME || d.status !== "lobby") return false; d.seats = d.seats.filter((s) => s.cid !== cid); });
  const copyLink = async () => {
    const url = location.origin + location.pathname + "?room=" + doc.code;
    try { await navigator.clipboard.writeText(url); window.dispatchEvent(new CustomEvent("soo-note", { detail: "Invite link copied." })); }
    catch (e) { window.prompt("Copy this invite link:", url); }
  };
  return (
    <div className="card-panel">
      <h2 style={{ marginTop: 0 }}>The Caucus Room</h2>
      <p>Room code: <span id="lobbyCode" className="mono" style={{ fontWeight: 700, fontSize: 22, letterSpacing: "0.12em" }}>{doc.code}</span><br />Share it with the other candidates, or fill empty seats with CPU bots below.</p>
      <div className="row"><button className="btn sm outline" onClick={copyLink}>Copy invite link</button></div>
      <div className="divider" />
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {slots.map((p, i) => (
          <div className="row" key={i} style={{ gap: 8 }}>
            <Pin color={p?.bot ? "GREEN" : p ? "BLUE" : null}>{i + 1}</Pin>
            <span style={{ flex: 1 }}>{p ? p.name + (p.cid === ME ? " (you)" : p.bot ? " (CPU)" : "") + (p.cid === doc.host ? " — Chair" : "") : <i style={{ opacity: 0.6 }}>Empty seat</i>}</span>
            {p?.bot && isHost && <button className="btn sm outline" onClick={() => removeSeat(p.cid)}>Remove</button>}
          </div>
        ))}
      </div>
      <div className="divider" />
      <GameOptions gameMode={gameMode} setGameMode={(m) => setOpt("gameMode", m)} debateOn={debateOn} setDebateOn={(v) => setOpt("debateOn", v)} disabled={!isHost} note={!isHost ? " (only the Chair can change this)" : ""} />
      <div className="divider" />
      {openSeats > 0 && isHost && (
        <div className="row" style={{ marginBottom: 10 }}>
          <button className="btn outline" onClick={addBot}>Add 1 CPU Candidate</button>
          <button className="btn outline" onClick={fillWithBots}>Fill Remaining {openSeats} Seat{openSeats === 1 ? "" : "s"} with CPUs</button>
        </div>
      )}
      {openSeats > 0 && <p style={{ opacity: 0.8 }}>Waiting for {openSeats} more candidate(s)… or add CPU bots to start now.</p>}
      {openSeats === 0 && isHost && <button className="btn gold lg" style={{ width: "100%" }} onClick={onBegin}>Begin the Campaign — Deal Hands</button>}
      {openSeats === 0 && !isHost && <p>Waiting for the Chair to deal hands…</p>}
      <div className="row" style={{ marginTop: 12 }}><button className="btn sm outline" onClick={onLeave}>Leave the room</button></div>
    </div>
  );
}

function StartScreen({ hidden, name, setName, tab, setTab, contRef, onLocal, onCreate, onJoin, doc, roomEdit, onBegin, onLeaveLobby, onSim, introOpen, setIntroOpen, busy, err }) {
  const inRoom = !!doc && doc.status === "lobby";
  return (
    <div className={`wrap ${hidden ? "hidden" : ""}`}>
      <div ref={contRef} />
      {introOpen ? <Splash onContinue={() => setIntroOpen(false)} /> : (
        <div style={{ textAlign: "center", marginTop: -6 }}><button className="linkish" onClick={() => setIntroOpen(true)}>New here? Here's the idea.</button></div>
      )}
      <div className="card-panel">
        <label htmlFor="sooName" style={{ fontFamily: "'Anton', sans-serif", textTransform: "uppercase", letterSpacing: "0.03em" }}>Your name</label>
        <input id="sooName" className="input" placeholder="Your name" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} style={{ marginTop: 4, marginBottom: 10 }} autoComplete="nickname" />
        <div className="mode-tabs" role="tablist">
          {[["bots", "Vs bots"], ["pass", "Pass and play"], ["online", "Online"]].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        {tab === "bots" && <LocalSetup kind="bots" you={name} onStart={onLocal} />}
        {tab === "pass" && <LocalSetup kind="pass" you={name} onStart={onLocal} />}
        <div className={tab === "online" ? "" : "hidden"}>
          <div id="onlineStart" className={inRoom ? "hidden" : ""}>
            <div className="grid2">
              <div>
                <h3 style={{ marginTop: 4 }}>Start a Caucus</h3>
                <p style={{ fontSize: 14, opacity: 0.8 }}>Found a new room for 5 players. Empty seats can be CPU candidates.</p>
                <button className="btn" style={{ width: "100%" }} id="createRoom" disabled={busy} onClick={onCreate}>Found Caucus</button>
              </div>
              <div>
                <h3 style={{ marginTop: 4 }}>Join a Caucus</h3>
                <p style={{ fontSize: 14, opacity: 0.8 }}>Enter the 5-letter room code a friend gave you.</p>
                <div className="row" style={{ flexWrap: "nowrap" }}>
                  <input id="joinCode" className="input mono" placeholder="ROOM CODE" maxLength={8} defaultValue="" style={{ textTransform: "uppercase", letterSpacing: "0.15em", flex: 1, minWidth: 0 }} onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("joinRoom").click(); }} />
                  <button className="btn gold" id="joinRoom" disabled={busy} onClick={() => onJoin(document.getElementById("joinCode").value)}>Join</button>
                  <button className="btn" id="watchRoom" title="See a game without playing, even one that has already started" disabled={busy} onClick={() => Watch.start(document.getElementById("joinCode").value.trim().toUpperCase())}>Watch</button>
                </div>
              </div>
            </div>
            <p className="netnote">{adapter.kind === "supabase" ? "Online rooms are ready." : adapter.petWorld ? "You're playing inside Pet World." : adapter.kind === "local" ? "Online rooms aren't set up on this site yet, so room codes only work between tabs in this browser." : "Online rooms are ready."}</p>
          </div>
          {inRoom && <Lobby doc={doc} onEdit={roomEdit} onBegin={onBegin} onLeave={onLeaveLobby} />}
        </div>
        {err && <p style={{ color: "#a6362c", fontWeight: 700, marginBottom: 0 }} role="alert">{err}</p>}
      </div>
      <div style={{ textAlign: "center" }}><button className="linkish" onClick={onSim}>Balance lab: run simulations</button></div>
    </div>
  );
}

// What to do next, in one line (the 💡 advice line)
function adviceFor(game, viewerId, ctx) {
  if (!game) return "";
  const s = O.stageOf(game);
  const name = (id) => game.players.find((p) => p.id === id)?.name || "someone";
  const w = O.waiting(game);
  const chairWait = w.length === 1 && w[0] === game.chair;
  if (s === "end") return "💡 The election has been called. See who forms the government below.";
  if (s === "consolidation") return ctx.isChair ? (game.consolidation1Done ? "💡 Consolidation is done. Tap Continue to Round 2." : "💡 Round 1 is over. Tap Run Consolidation: last place rolls up into the faction just above.") : "💡 Waiting for the Chair to run Consolidation…";
  if (s === "debate") {
    if (game.debateResolved) return ctx.isChair ? "💡 Debate is done. Tap Move to Card Play." : "💡 Debate is done. Waiting for the Chair to open Card Play…";
    if (w[0] === viewerId) return `💡 Your Debate turn: use ${DEBATE_MAP[game.debateActionId]?.name || "the action"} or pass.`;
    return `💡 Debate: waiting on ${name(w[0])}…`;
  }
  if (s === "cardplay") {
    if (ctx.curtain) return "💡 Pass the device: each candidate plays in private.";
    if (viewerId && w.includes(viewerId)) return "💡 Tap a State under a card to play it there, then Lock In.";
    return `💡 You're locked in. Waiting on ${w.map(name).join(", ")}…`;
  }
  if (chairWait && (game.tokenTurnIdx || 0) >= game.players.length) return ctx.isChair ? "💡 Nudging is done. Tap Finalize Round & Continue." : "💡 Waiting for the Chair to finalize the round…";
  if (game.pendingCatch && game.pendingCatch.playerId === w[0]) return w[0] === viewerId || ctx.localTurn ? `💡 ${ctx.localTurn && w[0] !== viewerId ? name(w[0]) + ": c" : "C"}aught! Double down or withdraw.` : `💡 ${name(w[0])} got caught and is deciding…`;
  if (w[0] === viewerId || ctx.localTurn) return `💡 ${ctx.localTurn && w[0] !== viewerId ? name(w[0]) + "'s" : "Your"} Nudge turn: nudge a play (pay, then roll) or pass.`;
  return `💡 Results are in. ${name(w[0])} is deciding whether to nudge…`;
}

function App() {
  const [screen, setScreen] = useState("start"); // 'start' | 'game' | 'sim'
  const [mode, setMode] = useState(null); // 'bots' | 'pass' | 'online'
  const [game, setGame] = useState(null);
  const [doc, setDoc] = useState(null);
  const [name, setNameState] = useState(() => profile.name() || store.get("name", ""));
  const [tab, setTab] = useState("bots");
  const [introOpen, setIntroOpen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [menu, setMenu] = useState(false);
  const [why, setWhy] = useState(null); // the open Why? sheet
  const whyN = useRef(0), lastRes = useRef(null);
  useEffect(() => { const h = (e) => setWhy({ a: e.detail, n: ++whyN.current }); window.addEventListener("soo-why", h); return () => window.removeEventListener("soo-why", h); }, []);
  const [confirm, setConfirm] = useState(null);
  const [paused, setPaused] = useState(false);
  const [fast, setFast] = useState(() => store.get("fastBots", false));
  const [sound, setSound] = useState(soundOn());
  const [reveal, setReveal] = useState(null); // pass and play: whose private screen is showing (key)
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
  useEffect(() => { window.__soo = Object.assign(window.__soo || {}, { game: () => gameRef.current, doc: () => docRef.current, me: ME }); }, []); // read-only, for the tests
  fastRef.current = fast; gameRef.current = game; modeRef.current = mode; pausedRef.current = paused; docRef.current = doc;

  const setName = (n) => { setNameState(n); store.set("name", n); profile.setName(n.trim()); };
  const say = useCallback((t) => { setNotice(t); clearTimeout(say.t); say.t = setTimeout(() => setNotice(null), 2600); }, []);
  useEffect(() => { const h = (e) => say(e.detail); window.addEventListener("soo-note", h); return () => window.removeEventListener("soo-note", h); }, [say]);
  useEffect(() => { if (!introOpen) store.set("seenIntro", true); }, [introOpen]);

  // ---------- beats: every bot (and other player's) move, one short line at a time ----------
  const [beatBusy, setBeatBusy] = useState(false);
  const pump = useCallback(() => {
    if (beatT.current) return;
    const next = beatQ.current.shift();
    if (!next) { setBeat(null); setBeatBusy(false); return; }
    beatT.current = "showing"; // the clock starts once the beat is on screen (effect below)
    setBeat(next); setBeatBusy(true);
  }, []);
  useEffect(() => {
    if (!beat || beatT.current !== "showing") return;
    const ms = fastRef.current ? 380 : beat.k === "submit" ? 900 : beat.last ? 1500 : 1100;
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { beatT.current = setTimeout(() => { beatT.current = null; pump(); }, ms); }); });
    return () => cancelAnimationFrame(raf);
  }, [beat]);
  const skipBeats = () => { beatQ.current = []; if (typeof beatT.current === "number") clearTimeout(beatT.current); beatT.current = null; setBeat(null); setBeatBusy(false); setThinking(null); };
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
    fresh.forEach((f) => { if (showFx(f, game)) f.steps.forEach((t, i) => beatQ.current.push({ text: t, stateId: f.stateId, k: f.k, roll: i === 1 && f.k === "nudge", last: i === f.steps.length - 1 && f.steps.length > 1 })); });
    if (beatQ.current.length) { setBeatBusy(true); pump(); }
  }, [game && game.fxN, game && game.gid]);
  // point at the State a beat is about (the camera follows the action)
  useEffect(() => {
    document.querySelectorAll(".hand-card.hot").forEach((e) => e.classList.remove("hot"));
    if (!beat || !beat.stateId) return;
    const el = document.querySelector(`[data-sid="${beat.stateId}"]`);
    if (!el) return;
    el.classList.add("hot");
    const r = el.getBoundingClientRect();
    if (!r.height) return; // folded away
    if (r.bottom < 70 || r.top > window.innerHeight - 40) el.scrollIntoView({ behavior: fastRef.current ? "auto" : "smooth", block: "center" });
  }, [beat]);

  // ---------- local game: apply, save ----------
  const saveNow = (g, m) => {
    if (!g || (m !== "bots" && m !== "pass")) return;
    if (O.isOver(g)) { Saves.clearLocal(); return; }
    const st = O.stageOf(g);
    const where = st === "debate" ? "Debate" : st === "cardplay" ? "Card Play" : st === "results" ? "Results" : st === "consolidation" ? "Consolidation" : "";
    Saves.saveLocal({ v: 1, game: g, mode: m, setup: lastSetupRef.current }, { label: m === "bots" ? "Caucus vs 4 bots" : "One-device caucus", detail: `Round ${g.round} of 5${where ? " · " + where : ""}` });
  };
  const lastSetupRef = useRef(null); lastSetupRef.current = lastSetup;
  const setLocalGame = (g) => { gameRef.current = g; setGame(g); saveNow(g, modeRef.current); };

  const dispatch = useCallback((pid, a) => {
    const act = { ...a, at: Date.now() };
    if (modeRef.current === "online") {
      const room = roomRef.current; if (!room) return;
      room.edit((d) => {
        if (d.paused || d.status !== "play" || !d.game) return false;
        try { d.game = O.apply(d.game, pid, act); } catch (e) { console.warn("refused:", e.message); return false; }
      });
      return;
    }
    if (pausedRef.current) return;
    let next;
    try { next = O.apply(gameRef.current, pid, act); } catch (e) { console.warn("refused:", e.message); say(e.message); return; }
    setLocalGame(next);
  }, [say]);

  // ---------- who is looking (online: me; one device: the human whose turn it is) ----------
  const humans = game ? game.players.filter((p) => !p.isBot) : [];
  const passMode = mode === "pass" && humans.length > 1;
  const stage = game ? O.stageOf(game) : null;
  const waitIds = game ? O.waiting(game) : [];
  const isChair = mode !== "online" ? true : !!game && game.chair === ME && !Watch.on;
  let viewer = mode === "online" ? ME : humans[0]?.id;
  let curtainFor = null; // pass and play: hand the device over before a private screen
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
      viewer = tp && !tp.isBot ? tp.id : humans[0]?.id;
    }
  }
  const act = useCallback((a, pid) => dispatch(pid || viewer, a), [dispatch, viewer]);
  const actChair = useCallback((a) => dispatch(mode === "online" ? ME : gameRef.current?.chair, a), [dispatch, mode]);

  // ---------- the CPU candidates (on this device, or on the Chair's screen online) ----------
  const runsBots = mode === "bots" || mode === "pass" || (mode === "online" && !!doc && doc.host === ME);
  const isPaused = mode === "online" ? !!(doc && doc.paused) : paused;
  useEffect(() => {
    if (!game || !runsBots || isPaused || beatBusy || O.isOver(game) || screen !== "game") return;
    const botId = O.waiting(game).find((id) => game.players.find((p) => p.id === id)?.isBot);
    if (!botId) return;
    const bot = game.players.find((p) => p.id === botId);
    const st = O.stageOf(game);
    const quiet = st === "cardplay"; // face-down plays: nothing to watch but the lock-in
    const ms = fast ? 220 : quiet ? 450 : 850;
    if (!quiet) setThinking(st === "results" ? `${bot.name} is looking over the results…` : `${bot.name} is thinking…`);
    const t = setTimeout(() => {
      setThinking(null);
      if (modeRef.current === "online") {
        const room = roomRef.current; if (!room) return;
        room.edit((d) => {
          if (d.paused || !d.game) return false;
          const a = B.botAction(d.game, botId);
          if (!a) return false;
          try { d.game = O.apply(d.game, botId, { ...a, at: Date.now() }); } catch (e) { console.warn("bot refused:", e.message); return false; }
        });
      } else {
        const a = B.botAction(gameRef.current, botId);
        if (a) dispatch(botId, a);
      }
    }, ms);
    return () => { clearTimeout(t); setThinking(null); };
  }, [game && game.v, game && game.gid, runsBots, isPaused, beatBusy, fast, screen]);

  // ---------- sound cues (the original's, unchanged) ----------
  const soundStateRef = useRef({ submittedCount: 0, debateResolved: false, round: 0, initialized: false });
  useEffect(() => {
    if (!game) { soundStateRef.current.initialized = false; return; }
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
    s.submittedCount = submittedCount; s.debateResolved = debateResolved; s.round = round; s.initialized = true;
  }, [game]);

  // when the table moves on (a new stage or round, or the result), start at the top of the page
  useEffect(() => { if (game && screen === "game") window.scrollTo({ top: 0 }); }, [game && game.round, stage, game && game.phase]);

  // ---------- the result for the shelf's score pad ----------
  useEffect(() => {
    if (!game || !O.isOver(game) || !game.results) return;
    const matchId = `${mode === "online" && doc ? doc.code : "local"}-${game.gid}`;
    if (postedRef.current[matchId]) return;
    postedRef.current[matchId] = true;
    const r = game.results;
    const placeOf = (c) => r.coalitionBoard.findIndex(([k]) => k === c) + 1;
    const detail = {
      type: "arcade:result", v: 1, game: "state-of-the-onion", matchId,
      mode: mode === "online" ? "online" : humans.length > 1 ? "pass" : "bots", rounds: game.round,
      players: game.players.map((p) => ({
        name: p.name, cid: p.isBot ? null : mode === "online" ? p.id : p.id === ME ? ME : null,
        bot: !!p.isBot, local: !p.isBot && (mode !== "online" || p.id === ME),
        place: placeOf(p.coalition), won: p.coalition === r.winnerColor, score: p.personalVotes,
      })),
    };
    try { if (window.parent !== window) window.parent.postMessage(detail, "*"); } catch (e) { /* not framed */ }
    try { window.dispatchEvent(new CustomEvent("arcade:result", { detail })); } catch (e) { /* old browser */ }
    if (mode === "online" && doc) Saves.forgetRoom(doc.code);
    if (mode !== "online") Saves.clearLocal();
  }, [game && game.phase]);

  // ---------- start, resume, quit ----------
  const freshView = (g) => { skipBeats(); seenFx.current = g ? g.fxN || 0 : 0; setReveal(null); setPaused(false); };
  const startLocal = (players, noMerge, noDebate, kind, sure) => {
    if (!sure && Saves.loadLocal()) {
      setConfirm({ title: "Start a new game?", text: "You have a saved game on this device. A new one replaces it.", yes: "Start new", no: "Keep it", onYes: () => startLocal(players, noMerge, noDebate, kind, true) });
      return;
    }
    unlockAudio();
    const seed = (Math.random() * 4294967296) >>> 0;
    const g = O.newGame({ seed, players, noMerge, noDebate, at: Date.now() });
    g.gid = seed;
    leaveRoomQuiet();
    setLastSetup({ players, noMerge, noDebate, kind });
    lastSetupRef.current = { players, noMerge, noDebate, kind };
    freshView(g); seenFx.current = 0; // let "Round 1 begins" play
    modeRef.current = kind; setMode(kind); setLocalGame(g); setScreen("game"); window.scrollTo(0, 0);
  };
  const resumeLocal = (save) => {
    const p = save && save.payload;
    if (!p || !p.game || !Array.isArray(p.game.players)) { Saves.clearLocal(); contApi.current && contApi.current.render(); return say("That saved game could not be read."); }
    unlockAudio(); leaveRoomQuiet();
    const g = clone(p.game);
    if (g.cardPlayStartedAt && save.at) g.cardPlayStartedAt += Math.max(0, Date.now() - save.at); // the clock doesn't run while the game sits saved
    setLastSetup(p.setup || null); lastSetupRef.current = p.setup || null;
    freshView(g); modeRef.current = p.mode || "bots"; setMode(p.mode || "bots"); gameRef.current = g; setGame(g); setScreen("game"); window.scrollTo(0, 0);
  };
  const toStart = () => {
    skipBeats(); Saves.closePause(); setPaused(false); setMenu(false);
    setScreen("start"); setGame(null); gameRef.current = null; setMode(null); modeRef.current = null;
    setTimeout(() => contApi.current && contApi.current.render(), 0); window.scrollTo(0, 0);
  };
  const saveAndQuit = () => { saveNow(gameRef.current, modeRef.current); Saves.flush(); toStart(); };
  const endGame = () => setConfirm({ title: "End this game?", text: "The saved game is thrown away.", yes: "End it", no: "Keep playing", onYes: () => { Saves.clearLocal(); toStart(); } });

  // ---------- online rooms ----------
  const onDoc = useCallback((d) => {
    d = Watch.look(d);
    if (!d) return;
    docRef.current = d; setDoc(d);
    if (d.status === "closed") { say("The Chair closed the room."); leaveRoomQuiet(); return; }
    if (d.status === "lobby") { if (!(d.seats || []).some((s) => s.cid === ME)) { leaveRoomQuiet(); } return; }
    if (d.status === "play" && d.game) {
      if (!d.game.players.some((p) => p.id === ME)) { say("That game has already started. Press Watch to see it."); leaveRoomQuiet(); return; }
      if (O.isOver(d.game)) Saves.forgetRoom(d.code);
      else Saves.rememberRoom(d.code, { label: "Caucus of 5", detail: `Round ${d.game.round} of 5` });
      const prev = gameRef.current;
      if (!prev || prev.gid !== d.game.gid) { freshView(d.game); }
      gameRef.current = d.game; setGame(d.game);
      if (modeRef.current !== "online") { modeRef.current = "online"; setMode("online"); }
      setScreen((s) => (s === "sim" ? s : "game"));
    }
  }, [say]);
  const leaveRoomQuiet = () => { if (roomRef.current) { roomRef.current.stop(); roomRef.current = null; } docRef.current = null; setDoc(null); };
  const enterRoom = (room) => { if (roomRef.current && roomRef.current !== room) roomRef.current.stop(); roomRef.current = room; room.start(1000); onDoc(room.doc); setIntroOpen(false); setTab("online"); setTimeout(() => { const el = document.getElementById("lobbyCode"); if (el) el.closest(".card-panel").scrollIntoView({ block: "start" }); }, 60); };
  // somebody watching: every hand, played card and card still to come is taken out, and this screen sits in the watched player's chair
  const enterRef = useRef(null); enterRef.current = enterRoom;
  useEffect(() => {
    Watch.mount({ net: Net, adapter, me: ME, toast: say, name: () => profile.name() || store.get("name", "") || "Someone", onDoc, enter: (r) => enterRef.current(r), players: (d) => d.game && d.game.players, can: (p) => !p.isBot, over: (d) => O.isOver(d.game),
      again: () => { gameRef.current = null; onDoc(roomRef.current.doc); },
      mask: (d) => { const v = d.game = O.view(d.game, null); v.rng = 0; },
      sit: (d, seat) => { const id = d.game.players[seat].id; d.game = JSON.parse(JSON.stringify(d.game).split(JSON.stringify(id)).join(JSON.stringify(ME))); } });
  }, []);
  const createRoom = async () => {
    if (!name.trim()) { setErr("Enter your name first."); return; }
    setErr(""); setBusy(true); unlockAudio();
    try {
      for (let i = 0; i < 5; i++) {
        const code = Net.newCode();
        const room = Net.Room(adapter, code, onDoc);
        const ok = await room.edit((d) => { if (d.rev > 0) return false; Object.assign(d, { code, host: ME, status: "lobby", game: null, seats: [{ cid: ME, name: name.trim(), bot: false }], opts: { gameMode: store.get("gameMode", "coalition"), debateOn: store.get("debateOn", true) } }); });
        if (ok) { enterRoom(room); return; }
        room.stop();
      }
      setErr("Couldn't reach the server. Check your connection and try again.");
    } finally { setBusy(false); }
  };
  const joinRoom = async (raw) => {
    const code = String(raw || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) { setErr("Enter a room code."); return; }
    setErr(""); setBusy(true); unlockAudio();
    try {
      const room = Net.Room(adapter, code, onDoc);
      const d = await room.refresh();
      if (!d) { room.stop(); setErr(room.offline ? "Couldn't reach the server." : "No room found with that code."); return; }
      if (d.status === "play") {
        if (d.game && d.game.players.some((p) => p.id === ME)) { enterRoom(room); return; }
        room.stop(); setErr("That caucus has already started. Press Watch to see it."); return;
      }
      if (!(d.seats || []).some((s) => s.cid === ME)) {
        if (!name.trim()) { room.stop(); setErr("Enter your name first."); return; }
        const ok = await room.edit((x) => { if (x.status !== "lobby" || x.seats.length >= 5) return false; if (x.seats.some((s) => s.cid === ME)) return; x.seats.push({ cid: ME, name: name.trim(), bot: false }); });
        if (!ok) { room.stop(); setErr("That room is full (5 players) or already playing."); return; }
      }
      enterRoom(room);
    } finally { setBusy(false); }
  };
  const joinRef = useRef(null); joinRef.current = joinRoom;
  const roomEdit = (fn) => roomRef.current && roomRef.current.edit(fn);
  const beginOnline = () => roomEdit((d) => {
    if (d.status !== "lobby" || d.host !== ME || d.seats.length < 5) return false;
    const seed = (Math.random() * 4294967296) >>> 0;
    const o = d.opts || {};
    d.game = O.newGame({ seed, roomCode: d.code, players: d.seats.map((s) => ({ id: s.cid, name: s.name, isBot: !!s.bot })), noMerge: o.gameMode === "chaos", noDebate: o.debateOn === false, chair: ME, at: Date.now() });
    d.game.gid = seed;
    d.status = "play"; d.open = false;
  });
  const leaveLobby = async () => {
    const room = roomRef.current; if (!room) return;
    await room.edit((d) => { if (d.status !== "lobby") return false; d.seats = d.seats.filter((s) => s.cid !== ME); if (d.host === ME) { const h = d.seats.find((s) => !s.bot); if (h) d.host = h.cid; else d.status = "closed"; } });
    leaveRoomQuiet();
  };
  const leaveForNow = () => { leaveRoomQuiet(); toStart(); };
  const leaveForGood = () => setConfirm({ title: "Leave for good?", text: "The room comes off your Continue list. The others can't finish without you.", yes: "Leave for good", no: "Stay", onYes: () => { if (docRef.current) Saves.forgetRoom(docRef.current.code); leaveRoomQuiet(); toStart(); } });

  // ---------- pause ----------
  const pause = () => {
    setMenu(false);
    if (mode === "online") { roomEdit((d) => { if (d.paused || d.status !== "play") return false; d.paused = { by: name.trim() || "Someone", cid: ME, at: Date.now() }; }); return; }
    setPaused(true); pausedRef.current = true; skipBeats(); saveNow(gameRef.current, modeRef.current); Saves.flush();
  };
  const resume = () => {
    if (mode === "online") {
      roomEdit((d) => { if (!d.paused) return false; if (d.game && d.game.cardPlayStartedAt) d.game.cardPlayStartedAt += Math.max(0, Date.now() - (d.paused.at || Date.now())); d.paused = null; });
      return;
    }
    const g = gameRef.current;
    if (g && g.cardPlayStartedAt && pausedAt.current) { const g2 = { ...g, cardPlayStartedAt: g.cardPlayStartedAt + (Date.now() - pausedAt.current) }; setLocalGame(g2); }
    setPaused(false); pausedRef.current = false;
  };
  const pausedAt = useRef(null);
  useEffect(() => {
    const p = mode === "online" ? doc && doc.paused : paused;
    if (p && screen === "game") {
      if (mode !== "online") pausedAt.current = pausedAt.current || Date.now();
      const title = mode === "online" ? (p.cid === ME ? "You paused the game" : `Paused by ${p.by}`) : "Paused";
      Saves.pauseSheet({ title, text: mode === "online" ? "No moves until someone resumes." : "The bots are waiting. Your game is saved.", resume, quit: mode === "online" ? leaveForNow : saveAndQuit, quitLabel: mode === "online" ? "Leave for now" : "Save and quit" });
    } else { pausedAt.current = null; Saves.closePause(); }
  }, [mode === "online" ? doc && doc.paused && doc.paused.at : paused, screen]);

  // ---------- the Continue card, ?resume=1 and invite links ----------
  useEffect(() => {
    contApi.current = Saves.mountContinue(contRef.current, {
      local: (s) => resumeLocal(s),
      room: (code) => { setTab("online"); joinRef.current(code); },
    });
    if (Saves.wantsResume()) { const s = Saves.loadLocal(); if (s) resumeLocal(s); }
    const q = new URLSearchParams(location.search);
    if (q.get("room")) { setTab("online"); const el = document.getElementById("joinCode"); if (el && !el.value) el.value = q.get("room").toUpperCase(); }
  }, []);
  useEffect(() => { if (screen === "start" && contApi.current) contApi.current.render(); }, [screen]);

  const toggleFast = () => { const v = !fast; setFast(v); store.set("fastBots", v); };
  const toggleSound = () => { const v = !sound; setSound(v); try { localStorage.setItem("soo:sound", v ? "on" : "off"); } catch (e) { /* ignore */ } };
  const playAgain = () => {
    const s = lastSetupRef.current;
    if (s) startLocal(s.players, s.noMerge, s.noDebate, s.kind, true); else toStart();
  };

  // ---------- render ----------
  if (stage === "results") lastRes.current = game; // for the line about last round
  const localTurn = mode !== "online" && stage === "results" && waitIds[0] && !game.players.find((p) => p.id === waitIds[0])?.isBot;
  const advice = adviceFor(game, viewer, { isChair, curtain: (mode === "pass" && stage === "cardplay" && !viewer) || !!curtainFor, localTurn });
  const barText = notice ? { cls: "note", text: notice } : beat ? { cls: "beat", text: beat.text, roll: beat.roll } : thinking ? { cls: "think", text: thinking } : { cls: "", text: advice };
  const showSkip = !!beat || beatBusy;
  const pendingPass = game && mode === "pass" && stage === "cardplay" ? humans.filter((p) => !(game.submitted || {})[p.id]) : [];
  const viewerPlayer = game && viewer ? game.players.find((p) => p.id === viewer) : null;

  const roundBody = () => {
    if (!game) return null;
    if (game.phase === "consolidation") return <ConsolidationScreen game={game} isHost={isChair} actChair={actChair} viewer={mode === "pass" && humans.length > 1 ? null : viewer} />;
    if (game.phase === "end") return (
      <>
      <div className="wrap" style={{ paddingBottom: 0 }}><FrontPage game={game} viewerId={mode === "online" ? ME : humans[0]?.id} /></div>
      <EndScreen game={game}>
        <div className="card-panel">
          <h3 style={{ marginTop: 0 }}>Who the CPU candidates were</h3>
          {game.players.filter((p) => p.isBot).map((p) => <p key={p.id} style={{ fontSize: 14, margin: "4px 0" }}><b>{p.name}</b> — {botPersonality(p.name).label}</p>)}
          <div className="endbtns">
            {mode !== "online" && <button className="btn gold lg" onClick={playAgain}>Play again</button>}
            <button className="btn outline lg" onClick={() => { if (mode === "online") leaveRoomQuiet(); toStart(); }}>Back to the start</button>
          </div>
        </div>
      </EndScreen>
      </>
    );
    const recap = viewer && lastRes.current && lastRes.current.round === game.round - 1 ? T.recap(lastRes.current, game, viewer) : null;
    const top = <>{recap && stage !== "results" && <p className="recap">{recap}</p>}<EventBanner game={game} viewer={viewer} /><div className="standings-slot"><StandingsPanel game={game} /></div></>;
    if (stage === "debate") {
      return (
        <div className="wrap round">
          {top}
          {isChair && game.debateResolved && (
            <div style={{ textAlign: "center", marginBottom: 10 }}><button className="btn lg gold" onClick={() => actChair({ t: "toCardplay" })}>Move to Card Play →</button></div>
          )}
          <div className="states-slot"><StatesOverview game={game} myId={viewer} /></div>
          {curtainFor ? (
            <div className="card-panel curtain">
              <h3>Pass the Device</h3>
              <p style={{ opacity: 0.8 }}>It's {curtainFor.name}'s Debate turn. Your hand stays private: hand the device over, then reveal.</p>
              <button className="btn gold lg" onClick={() => setReveal(`${game.round}:db:${curtainFor.id}`)}>I am {curtainFor.name} — Show My Screen</button>
            </div>
          ) : <DebatePanel game={game} myId={viewer} act={act} />}
          {isChair && game.debateResolved && <div style={{ textAlign: "right" }}><button className="btn lg gold" onClick={() => actChair({ t: "toCardplay" })}>Move to Card Play →</button></div>}
          {isChair && !game.debateResolved && <p style={{ opacity: 0.7, textAlign: "right" }}>Waiting for this round's Debate turn order to finish…</p>}
          {!isChair && <p style={{ opacity: 0.7 }}>Waiting for the Chair to open Card Play…</p>}
        </div>
      );
    }
    if (stage === "cardplay") {
      if (mode === "pass") {
        if (viewer) return <div className="wrap round">{top}<CardPlayPanel key={`${game.round}-${viewer}`} game={game} myId={viewer} act={(a) => { act(a, viewer); if (a.t === "submit") setReveal(null); }} /></div>;
        if (pendingPass.length) return <><PassScreen pending={pendingPass} onReveal={(id) => setReveal(`${game.round}:cp:${id}`)} label="Your hand and plays stay face-down until everyone has submitted." /><div className="wrap round" style={{ paddingTop: 0 }}>{top}</div></>;
        return <div className="wrap round">{top}<div className="card-panel">Waiting on CPU candidates to play…</div></div>;
      }
      return <div className="wrap round">{top}<CardPlayPanel key={`${game.round}-${viewer}`} game={game} myId={viewer} act={act} /></div>;
    }
    return <div className="wrap round">{top}<ResultsPanel game={game} myId={viewer} isHost={isChair} act={act} actChair={actChair} localMode={mode !== "online"} /></div>;
  };

  return (
    <div className="soo">
      <style>{FONT_STYLE + SHELF_CSS}</style>
      {screen !== "game" ? (
        <div className="masthead">
          {inShelf() && <a className="shelf-back" href="../../index.html">‹ Shelf</a>}
          <OnionMark />
          <h1>State of the Onion</h1>
          <div className="sub">A campaign of vegetables, votes, and vicious debate</div>
          <div className="mh-tools row">
            <button className="btn sm outline" style={{ color: "#fff", borderColor: "#fff" }} onClick={() => setShowHelp(true)}>How to Play</button>
          </div>
        </div>
      ) : (
        <div className="masthead compact">
          {inShelf() && <a className="shelf-back" href="../../index.html">‹ Shelf</a>}
          <h1>State of the Onion</h1>
          {game && game.phase !== "end" && <span className="round-pill">Round {game.round}/5</span>}
        </div>
      )}
      <HowToPlayModal open={showHelp} onClose={() => setShowHelp(false)} />

      {screen === "game" && game && (
        <div className="topbar">
        <div className="soo-bar">
          <button className="tbtn pause" onClick={pause} aria-label="Pause" title="Pause">⏸</button>
          <div className={`msg ${barText.cls}`} aria-live="polite">{barText.text}</div>
          {showSkip && <button className="tbtn txt" onClick={skipBeats}>Skip</button>}
          <button className="tbtn txt" onClick={() => setMenu(true)} aria-label="Menu">Menu</button>
        </div>
        {viewer && game.phase !== "end" && <YouStrip game={game} viewer={viewer} />}
        </div>
      )}

      <StartScreen hidden={screen !== "start"} name={name} setName={setName} tab={tab} setTab={setTab} contRef={contRef}
        onLocal={startLocal} onCreate={createRoom} onJoin={joinRoom} doc={doc} roomEdit={roomEdit} onBegin={beginOnline}
        onLeaveLobby={leaveLobby} onSim={() => setScreen("sim")} introOpen={introOpen} setIntroOpen={setIntroOpen} busy={busy} err={err} />

      {screen === "sim" && (
        <>
          <SimPanel />
          <div className="wrap" style={{ paddingTop: 0 }}><button className="btn outline" onClick={() => setScreen("start")}>‹ Back</button></div>
        </>
      )}

      {screen === "game" && game && roundBody()}
      {why && game && viewer && <WhySheet key={why.n} game={game} viewer={viewer} start={why.a} onClose={() => setWhy(null)} />}

      {screen === "game" && game && (
        <div className="wrap">
          <div className="log">{(game.log || []).slice(-8).map((l, i) => <div key={i}>› {l}</div>)}</div>
        </div>
      )}

      {menu && (
        <Sheet onClose={() => setMenu(false)}>
          <h2>Menu</h2>
          <div className="stack">
            <button className="btn gold" onClick={() => { setMenu(false); setShowHelp(true); }}>How to Play</button>
            <button className="btn" onClick={pause}>⏸ Pause</button>
            <button className="btn outline" onClick={toggleFast}>Fast bots: {fast ? "On" : "Off"}</button>
            <button className="btn outline" onClick={toggleSound}>Sound: {sound ? "On" : "Off"}</button>
            {mode === "online" ? (
              <>
                <button className="btn outline" onClick={() => { setMenu(false); leaveForNow(); }}>Leave for now</button>
                <button className="btn outline" onClick={() => { setMenu(false); leaveForGood(); }}>Leave for good</button>
              </>
            ) : (
              <>
                <button className="btn outline" onClick={() => { setMenu(false); saveAndQuit(); }}>Save and quit</button>
                <button className="btn outline" onClick={() => { setMenu(false); endGame(); }}>End this game</button>
              </>
            )}
            <button className="btn outline" onClick={() => setMenu(false)}>Close</button>
          </div>
          <p className="credit">A game by Andy Mattick</p>
        </Sheet>
      )}
      {confirm && (
        <Sheet onClose={() => setConfirm(null)}>
          <h2>{confirm.title}</h2>
          <p>{confirm.text}</p>
          <div className="stack">
            <button className="btn gold" onClick={() => { const f = confirm.onYes; setConfirm(null); f(); }}>{confirm.yes}</button>
            <button className="btn outline" onClick={() => setConfirm(null)}>{confirm.no}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

// Render once, synchronously, so lobby.js (loaded next) finds #onlineStart, #joinCode and #joinRoom.
(function mount() {
  const el = document.getElementById("app");
  const root = ReactDOM.createRoot(el);
  ReactDOM.flushSync(() => root.render(<App />));
  window.__soo = Object.assign(window.__soo || {}, { O, B, version: 1 });
})();
