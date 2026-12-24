#!/usr/bin/env node
// node pipeline/checks/run-all.mjs <game-src-dir> [--json] [--quick]
// node pipeline/checks/run-all.mjs --all <games-src-root> [--md] [--quick]
//
// The scripted gates of the prototype pipeline (README.md). They cost no tokens: plain Node, no packages, no browser,
// a few seconds a game. Each check prints PASS, WARN or FAIL with the reasons; the exit code is 1 if any check FAILs.
//   unity    the engine loads in a bare JS context (no window/document/require), the standard API exists, the state is
//            plain JSON with no locale-formatted text, newGame(seed) is the same twice, a replay of the action log is
//            exact, a mid-game JSON save continues exactly, the bots don't change the state or read the dice (FAIL gate)
//   kit      save.js loaded, Continue card, pause sheet, GameSave.whoMoves, no secret key anywhere       (FAIL gate)
//            and, for a game that carries art.js: loaded, art/manifest.json present and every listed file there
//   explain  guided tour, How to play, 💡 advice line, hover intents, checklists for blocked actions    (WARN only)
//   pacing   bots are watchable: a Fast bots setting, a Skip, a pacing test                              (WARN only)
//   waiting  the README says how much of the game is spent watching others, or that nobody waits            (FAIL gate)
//   steps    the game's STEPS.md has a line for every step of pipeline/STEPS.md, done or dropped by Andy        (FAIL gate)
//   tests    tests/sim.js, a real bot no-peek test (games with hidden information), a smoke test, a save test (FAIL gate)
// Every check has self-tests in checks/selftest/ (node pipeline/checks/selftest/run.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { findApi, loadList, bareEngine as bareEngine0, jsonProblems, localeProblems, RNG_FIELDS, canon, firstDiff, playBots, replay, listFiles, read, grepFiles, scriptsOf } from './lib.mjs';

const PASS = 'PASS', WARN = 'WARN', FAIL = 'FAIL';
// Engine code a JS interpreter inside Unity (Jint) can't run, or runs differently from a browser.
export const PORTABILITY = [
  [/function\s*\*|\byield\b/g, 'generators (Jint has none)'],
  [/\.toLocale(String|DateString|TimeString)\(|\blocaleCompare\(|\bIntl\./g, 'locale-dependent text (differs by machine: use a fixed format)'],
  [/\bSharedArrayBuffer\b|\bAtomics\./g, 'shared memory'],
  [/\bimport\(|^\s*import\s|^\s*export\s/gm, 'ES modules (load as plain scripts)'],
  [/\bstructuredClone\(|\bsetTimeout\(|\bsetInterval\(|\brequestAnimationFrame\(|\bfetch\(|\blocalStorage\b/g, 'browser-only calls']
];
const worst = rs => (rs.includes(FAIL) ? FAIL : rs.includes(WARN) ? WARN : PASS);
// every engine the unity check loads tags locale-formatted text, so it can see whether any reaches the state
const bareEngine = (dir, file) => bareEngine0(dir, file, { markLocale: true });

// Does the bot's choice depend on the game's own generator (the dice still to come)? Replays the log and, at up to
// `probes` evenly spaced states, asks the bot again with the generator fields scrambled. A bot that reads them, even
// for a tie-break, peeks at the future rolls (and one that draws from them changes the state). Returns the first
// difference as text, or null; also how many states were probed.
export function botReadsDice(ctx, init, log, { probes = 40, maxMs = 15000 } = {}) {
  const A = ctx.GAME_API, t0 = Date.now(), every = Math.max(1, Math.floor(log.length / probes));
  let st = JSON.parse(init), n = 0;
  for (let i = 0; i < log.length && Date.now() - t0 < maxMs; i++) {
    if (i % every === 0) {
      const keys = RNG_FIELDS.filter(k => typeof st[k] === 'number');
      if (!keys.length) return { diff: null, n };
      const pid = A.actor(st), a = canon(A.botAction(JSON.parse(JSON.stringify(st)), pid));
      for (const salt of [0x5bd1e995, 0x2545f491]) {
        const s2 = JSON.parse(JSON.stringify(st)); for (const k of keys) s2[k] = (s2[k] ^ salt ^ Math.imul(i + 1, 7919)) | 0;
        const b = canon(A.botAction(s2, pid)); n++;
        if (a !== b) return { diff: `action ${i}, seat ${pid}: ${a.slice(0, 70)} vs ${b.slice(0, 70)} with st.${keys.join('/st.')} changed`, n };
      }
    }
    st = A.apply(st, log[i].p, JSON.parse(JSON.stringify(log[i].a)));
  }
  return { diff: null, n };
}

// ---------- a. Unity-ready ----------
export function checkUnity(dir, { quick = false } = {}) {
  const notes = [], st8 = [];
  const add = (s, m) => { st8.push(s); notes.push(`${s === PASS ? '✓' : s === WARN ? '!' : '✗'} ${m}`); };
  const api = findApi(dir);
  if (!api) { add(FAIL, 'no api.js (the standard engine API) and no pipeline adapter for this folder'); return { status: FAIL, notes }; }
  add(api.own ? PASS : WARN, api.own ? 'api.js shipped by the game' : `API from the pipeline shim adapters/${path.basename(api.file)} (copy it into the game as api.js)`);
  let ctx;
  try { ctx = bareEngine(dir, api.file); add(PASS, 'engine loads in a bare JS context (no window, document, require, module, timers)'); }
  catch (e) { add(FAIL, `engine does not load in a bare JS context: ${e.message}`); return { status: FAIL, notes }; }
  const A = ctx.GAME_API, need = ['newGame', 'actor', 'botAction', 'apply', 'isOver'];
  const missing = need.filter(k => typeof (A && A[k]) !== 'function');
  if (missing.length) { add(FAIL, `GAME_API is missing ${missing.join(', ')}`); return { status: FAIL, notes }; }
  add(PASS, `API: ${need.join('/')}${typeof A.result === 'function' ? '/result' : ''} (engine global ${A.engine || '?'})`);
  // what a JS interpreter inside Unity (Jint) lacks, or does differently from a browser
  const port = [];
  for (const f of loadList(api.file)) {
    const t = read(dir, f).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    for (const [re, what] of PORTABILITY) { const n = (t.match(re) || []).length; if (n) port.push(`${f}: ${what} ×${n}`); }
  }
  if (port.length) add(WARN, `portability: ${port.join('; ')}`);

  const seeds = quick ? [11] : [11, 2027];
  for (const seed of seeds) {
    let a;
    const probs = [], soft = [], loc = [];
    const callsBefore = { ...ctx.__calls };
    try {
      a = playBots(ctx, seed, { maxSteps: quick ? 600 : 2500, maxMs: quick ? 8000 : 20000, sampleEvery: 25, pureEvery: 7, onSample: s => { if (probs.length < 3) probs.push(...jsonProblems(s, 3)); if (soft.length < 3) soft.push(...jsonProblems(s, 3, true)); if (loc.length < 3) loc.push(...localeProblems(s, 3)); } });
    } catch (e) { add(FAIL, `seed ${seed}: an all-bot game threw: ${e.message}`); continue; }
    probs.push(...jsonProblems(JSON.parse(a.init), 3), ...jsonProblems(a.st, 3));
    soft.push(...jsonProblems(a.st, 3, true));
    loc.push(...localeProblems(JSON.parse(a.init), 3), ...localeProblems(a.st, 3));
    const label = `seed ${seed} (${a.steps} actions${a.over ? ', game over' : ', capped'})`;
    if (probs.length) add(FAIL, `${label}: state is not plain JSON: ${[...new Set(probs)].slice(0, 3).join('; ')}`);
    else add(PASS, `${label}: state is plain JSON throughout (${Math.round(JSON.stringify(a.st).length / 1024)} KB at the end)`);
    if (loc.length) add(FAIL, `${label}: locale-formatted text in the state (toLocaleString differs by machine, so replays and saves differ): ${[...new Set(loc)].slice(0, 3).join('; ')}. Keep plain numbers in the state and format them on screen`);
    if (!probs.length && soft.length) add(WARN, `${label}: fields set to undefined (dropped by JSON; fine for the rules, tidy for a C# port): ${[...new Set(soft.map(x => x.replace(/\[\d+\]/g, '[]')))].slice(0, 3).join('; ')}`);
    const dRandom = ctx.__calls.random - callsBefore.random, dNow = ctx.__calls.now - callsBefore.now;
    // newGame must be a pure function of the seed (otherwise a golden replay needs the stored initial state)
    try {
      const c2 = bareEngine(dir, api.file), i2 = JSON.stringify(c2.GAME_API.newGame(seed));
      const d = firstDiff(JSON.parse(a.init), JSON.parse(i2));
      if (d) add(FAIL, `seed ${seed}: newGame(seed) is not the same twice (${d}): game ids and everything else in newGame must come from the seed (no Date.now or Math.random)`);
    } catch (e) { add(FAIL, `seed ${seed}: newGame threw in a fresh context: ${e.message}`); }
    // the action log replays exactly, in a fresh context
    try {
      const c3 = bareEngine(dir, api.file), r = replay(c3, a.init, a.log), d = firstDiff(JSON.parse(canon(a.st)), JSON.parse(canon(r)));
      if (d) add(FAIL, `seed ${seed}: replaying the action log gives a different state (${d})`); else add(PASS, `seed ${seed}: replay of the action log is exact`);
    } catch (e) { add(FAIL, `seed ${seed}: replay threw: ${e.message}`); }
    // a mid-game JSON save carries on exactly (what save.js and a Unity save file rely on)
    try {
      const m = Math.floor(a.log.length / 2), c4 = bareEngine(dir, api.file);
      const midJson = JSON.stringify(replay(c4, a.init, a.log.slice(0, m)));
      const c5 = bareEngine(dir, api.file), r = replay(c5, midJson, a.log, m), d = firstDiff(JSON.parse(canon(a.st)), JSON.parse(canon(r)));
      if (d) add(FAIL, `seed ${seed}: a JSON save at action ${m} does not carry on exactly (${d})`); else add(PASS, `seed ${seed}: a JSON save at action ${m} carries on exactly`);
    } catch (e) { add(FAIL, `seed ${seed}: save and continue threw: ${e.message}`); }
    // the bots choose the same moves from the same state (needed for bot golden tests)
    try {
      const c6 = bareEngine(dir, api.file), b = playBots(c6, seed, { init: a.init, maxSteps: a.steps, maxMs: 60000 });
      const i = a.log.findIndex((x, k) => canon(x) !== canon(b.log[k]));
      if (i >= 0) add(WARN, `seed ${seed}: the bots chose differently on a second run (first at action ${i})`); else add(PASS, `seed ${seed}: bots are deterministic`);
    } catch (e) { add(WARN, `seed ${seed}: second bot run threw: ${e.message}`); }
    // the bots never read the game's own generator (the dice still to come), not even for a tie-break
    try {
      const c7 = bareEngine(dir, api.file), r = botReadsDice(c7, a.init, a.log, { probes: quick ? 15 : 40 });
      if (r.diff) add(FAIL, `seed ${seed}: the bot's choice depends on the dice still to come (${r.diff}): a bot must not read the game's generator, even for a tie-break; give it its own stream (a hash of what its seat sees, or a separate bot seed)`);
      else if (r.n) add(PASS, `seed ${seed}: bots don't read the dice to come (${r.n} probes with st.${RNG_FIELDS.join('/')} scrambled)`);
    } catch (e) { add(WARN, `seed ${seed}: the dice-peek probe threw: ${e.message}`); }
    if (dRandom || dNow) add(WARN, `seed ${seed}: the rules (newGame or apply) called ${dRandom ? `Math.random ×${dRandom}` : ''}${dRandom && dNow ? ' and ' : ''}${dNow ? `Date.now ×${dNow}` : ''} (use the seeded generator in the state)`);
  }
  return { status: worst(st8), notes };
}

// ---------- b. Kit ----------
export function checkKit(dir) {
  const notes = [], rs = [];
  const add = (s, m) => { rs.push(s); notes.push(`${s === PASS ? '✓' : s === WARN ? '!' : '✗'} ${m}`); };
  const scripts = scriptsOf(dir);
  const hasSave = fs.existsSync(path.join(dir, 'save.js'));
  if (!hasSave) add(FAIL, 'save.js missing (pause, save and come back: GAME-CONTRACT rule 8)');
  else if (!scripts.includes('save.js')) add(FAIL, 'save.js is not loaded by index.html');
  else {
    const iNet = scripts.indexOf('net.js'), iSave = scripts.indexOf('save.js'), iUi = scripts.indexOf('ui.js');
    add(iNet >= 0 && iNet < iSave && (iUi < 0 || iSave < iUi) ? PASS : WARN, iNet >= 0 && iNet < iSave && (iUi < 0 || iSave < iUi) ? 'save.js loaded after net.js and before ui.js' : 'save.js should load after net.js and before ui.js');
  }
  const code = listFiles(dir, ['.js', '.html']).filter(f => !/^tests\//.test(f) && f !== 'save.js');
  const has = re => code.some(f => re.test(read(dir, f)));
  add(has(/GameSave\.whoMoves\s*=|\.whoMoves\s*=/) ? PASS : FAIL, has(/\.whoMoves\s*=/) ? 'GameSave.whoMoves hook set (turn alerts)' : 'no GameSave.whoMoves hook (turn alerts: GAME-CONTRACT rule 10)');
  if (hasSave) {
    add(has(/mountContinue/) ? PASS : FAIL, has(/mountContinue/) ? 'Continue card on the start screen' : 'no Continue card (Saves.mountContinue)');
    add(has(/pauseSheet/) ? PASS : FAIL, has(/pauseSheet/) ? 'pause sheet' : 'no pause sheet (Saves.pauseSheet)');
  }
  for (const f of ['config.js', 'net.js', 'lobby.js']) if (!fs.existsSync(path.join(dir, f))) add(FAIL, `${f} missing (GAME-CONTRACT rules 1-3)`);
  // secrets: a real-looking key anywhere, or a secret key as the config's value. The config's comment that names
  // sb_secret as the key never to use is fine.
  const cfg = read(dir, 'config.js'), val = /supabaseAnonKey\s*:\s*['"`]([^'"`]*)['"`]/.exec(cfg);
  const leaks = [];
  if (val && /^sb_secret/.test(val[1])) leaks.push('config.js: supabaseAnonKey is an sb_secret key');
  for (const f of listFiles(dir, ['.js', '.html', '.json', '.md', '.toml', '.env', '.sql'])) {
    const t = read(dir, f);
    if (/sb_secret_[A-Za-z0-9_-]{8,}/.test(t)) leaks.push(`${f}: an sb_secret_ key`);
    for (const m of t.matchAll(/eyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/g)) {
      try { if (/service_role/.test(Buffer.from(m[1], 'base64url').toString())) leaks.push(`${f}: a service_role JWT`); } catch { /* not a JWT */ }
    }
  }
  if (leaks.length) add(FAIL, `SECRET KEY in the source: ${leaks.join('; ')}`); else add(PASS, 'no secret keys (sb_secret / service_role) in the source');
  // the shared save.js drifting from the kit is worth knowing, not a failure
  const kit = path.resolve(dir, '..', '..', 'arcade-kit', 'save.js');
  if (hasSave && fs.existsSync(kit) && read(dir, 'save.js') !== fs.readFileSync(kit, 'utf8')) add(WARN, 'save.js differs from arcade-kit/save.js (an older or edited copy)');
  // pictures (arcade-kit/ART.md): only for a game that has opted in by carrying the kit's art.js. Some older games have
  // their own art.js with their code drawings (Last Stand, Legions, Midnight Manor, Rust Runners): that isn't the hook,
  // so no manifest is fetched and none is needed (report Dec 6, 2026: recopying the kit file there would wipe the art).
  const KIT_ART = /Game Shelf kit: art\.js|\broot\.Art\s*=|\bArt\.ready\b/;
  if (fs.existsSync(path.join(dir, 'art.js')) && !KIT_ART.test(read(dir, 'art.js'))) add(PASS, "art.js is the game's own drawing code, not the kit's picture hook (no manifest needed)");
  else if (fs.existsSync(path.join(dir, 'art.js'))) {
    if (!scripts.includes('art.js')) add(FAIL, 'art.js is in the folder but not loaded by index.html (ART.md)');
    else if (scripts.indexOf('art.js') > Math.min(...['render.js', 'ui.js'].map(f => scripts.indexOf(f)).filter(i => i >= 0), Infinity)) add(WARN, 'art.js should load before the renderer and ui.js (ART.md)');
    const mf = path.join(dir, 'art', 'manifest.json');
    if (!fs.existsSync(mf)) add(WARN, 'art.js loaded but no art/manifest.json: a 404 on every load (ship {} when there are no pictures)');
    else {
      let m = null; try { m = JSON.parse(fs.readFileSync(mf, 'utf8')); } catch { /* reported below */ }
      if (!m || typeof m !== 'object' || Array.isArray(m)) add(FAIL, 'art/manifest.json is not a JSON object like {"plane-falcons": "plane-falcons.png"}');
      else {
        const gone = Object.entries(m).filter(([, f]) => typeof f !== 'string' || !fs.existsSync(path.join(dir, 'art', f)));
        if (gone.length) add(FAIL, `art/manifest.json lists pictures whose files are missing: ${gone.map(([k]) => k).join(', ')}`);
        else add(PASS, `art.js loaded, art/manifest.json lists ${Object.keys(m).length} picture(s), every file present`);
      }
    }
    const kitArt = path.resolve(dir, '..', '..', 'arcade-kit', 'art.js');
    if (fs.existsSync(kitArt) && read(dir, 'art.js') !== fs.readFileSync(kitArt, 'utf8')) add(WARN, 'art.js differs from arcade-kit/art.js (an older or edited copy)');
  }
  return { status: worst(rs), notes };
}

// ---------- c. Explain-itself (warning only) ----------
export const EXPLAIN = [
  { k: 'tour', what: 'guided first-game tour', re: /\bTOUR\b|startTour|coachStep|id=["']coach/ },
  { k: 'howto', what: 'How to play', re: /How to play/i },
  { k: 'advice', what: '💡 "what to do next" advice line', re: /💡[\s\S]{0,4000}advice|advice[\s\S]{0,4000}💡/ },
  { k: 'cards', what: 'hover/tap info cards on pieces and spaces', re: /showCard|hoverCard|infoCard|tipCard/, file: 'tests/hover.js' },
  // "intents" (plural) or a "Next <side> turn:" card line; a single "intent" is usually a bot's pacing beat, not this
  { k: 'intents', what: 'intents (hover a piece to see what it will do next)', re: /\bintents\b|Next [A-Z][\w ]{0,20} turn:/ },
  { k: 'checklist', what: 'checklists or reasons for blocked actions', re: /[Cc]hecklist|whyNot|why[A-Z]\w*\(|blockedReason/ },
  // a Why? button that keeps answering until it reaches how you win (briefs/14-why-why-why.md)
  { k: 'why', what: 'Why? on choices and numbers (only games with layers need it)', re: /\bWhy\?/ }
];
// code without its comments (a comment that names a feature isn't the feature); keeps "https://" in strings
const uncomment = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1');
export function checkExplain(dir) {
  const code = listFiles(dir, ['.js', '.html']).filter(f => !/^tests\//.test(f));
  const text = code.map(f => uncomment(read(dir, f))).join('\n');
  const got = x => x.re.test(text) || (x.file && fs.existsSync(path.join(dir, x.file)));
  const have = EXPLAIN.filter(got), miss = EXPLAIN.filter(x => !got(x));
  const tests = ['explain.js', 'ux.js', 'v2shots.js', 'tour.js', 'walkthrough.js'].filter(f => fs.existsSync(path.join(dir, 'tests', f)));
  const notes = [...have.map(x => `✓ ${x.what}`), ...miss.map(x => `! no ${x.what}`), tests.length ? `✓ explain tests: ${tests.join(', ')}` : '! no explain-itself test (tests/explain.js or tests/ux.js)'];
  return { status: miss.length || !tests.length ? WARN : PASS, notes, score: have.length + (tests.length ? 1 : 0), of: EXPLAIN.length + 1, have: have.map(x => x.k) };
}

// ---------- e. Watchable bots (warning only) ----------
export function checkPacing(dir) {
  const code = listFiles(dir, ['.js', '.html']).filter(f => !/^tests\//.test(f));
  const text = code.map(f => uncomment(read(dir, f))).join('\n'), notes = [], rs = [];
  const add = (s, m) => { rs.push(s); notes.push(`${s === PASS ? '✓' : '!'} ${m}`); };
  const fast = /[Ff]ast bots|Bots: fast|[Ff]ast replays|\bfastBots\b/.test(text);
  add(fast ? PASS : WARN, fast ? '"Fast bots" setting' : 'no "Fast bots" setting');
  add(/\bSkip\b/.test(text) ? PASS : WARN, /\bSkip\b/.test(text) ? 'a Skip control' : 'no Skip control');
  const t = ['pacing-test.js', 'seq-test.js'].filter(f => fs.existsSync(path.join(dir, 'tests', f)));
  add(t.length ? PASS : WARN, t.length ? `pacing test: ${t.join(', ')}` : 'no tests/pacing-test.js');
  return { status: worst(rs), notes };
}

// ---------- f. Less waiting (briefs/11-less-waiting.md) ----------
// Could it be played simultaneously? Andy asked for that question on Dec 4, 2026, and on Dec 24 it turned out a game had
// shipped without anybody asking it, because no script looked. The answer goes in the README, with its numbers.
export function checkWaiting(dir) {
  const md = fs.existsSync(path.join(dir, 'README.md')) ? read(dir, 'README.md') : '', m = /^#{2,3} Waiting\b[^\n]*\n([\s\S]*?)(?=^#{1,3} |(?![\s\S]))/m.exec(md);
  if (!m) return { status: FAIL, notes: ['✗ no "## Waiting" in README.md: could players choose at the same time? Measure it (briefs/11-less-waiting.md) and write what you found'] };
  if (!/\d/.test(m[1]) && !/one player|real time|nobody waits/i.test(m[1])) return { status: FAIL, notes: ['✗ "## Waiting" has no numbers (or, for a game with no turns, the words "nobody waits")'] };
  return { status: PASS, notes: ['✓ README says how much waiting there is'] };
}

// ---------- g. Every step was done (pipeline/STEPS.md) ----------
// Andy, Dec 24, 2026: "You don't get to choose which steps we use."
export const STEPS = ['Questions', 'Design', 'Build', 'Balance', 'Looks', 'Explains itself', 'Less waiting', 'Why, why, why', 'Fresh eyes', 'Fix', 'Every test', 'Ship', 'Andy plays', 'Weekly report', 'Unity-ready'];
const LATER = ['Ship', 'Andy plays', 'Weekly report', 'Unity-ready']; // these come after the game is on the shelf
export function checkSteps(dir) {
  if (!fs.existsSync(path.join(dir, 'STEPS.md'))) return { status: FAIL, notes: ['✗ no STEPS.md: write one line for each step of pipeline/STEPS.md'] };
  const lines = read(dir, 'STEPS.md').split('\n'), bad = [];
  STEPS.forEach((s, i) => {
    const l = lines.find(x => x.startsWith(`${i + 1}. ${s}:`)), t = l && l.slice(l.indexOf(':') + 1).trim();
    if (!t) bad.push(`✗ step ${i + 1}, ${s}: nothing written`);
    else if (/^done \d{4}-\d\d-\d\d, .{10,}/.test(t) || /^dropped by Andy \d{4}-\d\d-\d\d, ["“].{2,}["”]/.test(t) || (LATER.includes(s) && /^next\b/.test(t))) return;
    else bad.push(`✗ step ${i + 1}, ${s}: "${t.slice(0, 60)}" is not "done <date>, what was found" or "dropped by Andy <date>, his words"`);
  });
  return bad.length ? { status: FAIL, notes: bad } : { status: PASS, notes: ['✓ all 15 steps done, or dropped by Andy'] };
}

// ---------- d. Tests present ----------
// Is this test file a real no-peek test of the bots? The word "peek" alone isn't one (a comment, a CSS ".peek" class,
// or a test that only checks the advice line on a shuffled state). It counts when its code (comments stripped):
//   - calls a bot on a shuffled or changed copy of the state: bot(shuffleHidden(st…)…), or s2 = shuffle…(…) / scramble…
//     / a clone that is then given to a bot: botAction(s2, …);
//   - or is named for it (nopeek.js, peek.js…) and calls a bot;
//   - or counts the peeks it finds (peeks++, peek.gang++: device tests that check what each screen holds).
const BOT_CALL = String.raw`\b(?:bot[A-Z]\w*|botAct\w*|\w*Bot|botOrders|botMove)\s*\(`;
export function noPeekKind(file, src) {
  const t = uncomment(src);
  if (!new RegExp(BOT_CALL).test(t) && !/\bpeek(?:s|ed|Bad)?\s*(?:\+\+|\+=)|\bpeek\.\w+\s*(?:\+\+|\+=)/i.test(t)) return null;
  const changed = new Set();
  for (const m of t.matchAll(/\b(\w+)\s*=\s*(?:\w+\.)?(?:shuffle\w*|scramble\w*|hide\w*|clone|deepClone)\s*\(/g)) changed.add(m[1]);
  for (const m of t.matchAll(/\b(\w+)\s*=\s*JSON\.parse\(\s*(?:JSON\.stringify|J)\(/g)) changed.add(m[1]);
  if (new RegExp(BOT_CALL + String.raw`\s*(?:\w+\.)?(?:shuffle\w*|scramble\w*)\s*\(`).test(t)) return 'a bot on a shuffled state';
  // a changed copy given to a bot, and the bot's two answers compared (on that line or the next), in a file about peeking
  const lines = t.split('\n'), cmp = /(?:JSON\.stringify|\bJ|\bcanon)\([^\n]*\)\s*[!=]==?\s*(?:JSON\.stringify|\bJ|\bcanon)\(/;
  const onCopy = v => new RegExp(BOT_CALL + String.raw`\s*(?:\w+\.)?(?:\w+\()?\s*` + v + String.raw`\b`);
  if (/peek/i.test(src) && lines.some((l, i) => [...changed].some(v => onCopy(v).test(l)) && (cmp.test(l) || cmp.test(lines[i + 1] || '')))) return 'a bot on a changed copy';
  if (/peek/i.test(path.basename(file)) && new RegExp(BOT_CALL).test(t)) return 'a no-peek file that calls the bots';
  if (/\bpeek(?:s|ed|Bad)?\s*(?:\+\+|\+=)|\bpeek\.\w+\s*(?:\+\+|\+=)/i.test(t)) return 'counts peeks';
  return null;
}
export function checkTests(dir) {
  const notes = [], rs = [], T = f => fs.existsSync(path.join(dir, 'tests', f));
  const add = (s, m) => { rs.push(s); notes.push(`${s === PASS ? '✓' : s === WARN ? '!' : '✗'} ${m}`); };
  const tests = fs.existsSync(path.join(dir, 'tests')) ? listFiles(path.join(dir, 'tests'), ['.js']) : [];
  const tread = f => read(path.join(dir, 'tests'), f);
  add(T('sim.js') ? PASS : FAIL, T('sim.js') ? 'tests/sim.js (all-bot games)' : 'no tests/sim.js (GAME-CONTRACT rule 7: 1,000 all-bot games)');
  const api = findApi(dir); let hidden = true;
  if (api) { const m = /hidden\s*:\s*(true|false)/.exec(read(path.dirname(api.file), path.basename(api.file))); if (m) hidden = m[1] === 'true'; }
  const peekFiles = tests.map(f => [f, noPeekKind(f, tread(f))]).filter(x => x[1]);
  const wordOnly = tests.filter(f => /peek/i.test(tread(f)) && !peekFiles.some(x => x[0] === f));
  if (!hidden) add(PASS, 'no-peek test not needed (no hidden information, says api.js)');
  else if (peekFiles.length) add(PASS, `no-peek test: ${peekFiles.map(([f, k]) => `${f} (${k})`).join(', ')}`);
  else add(FAIL, `hidden information but no no-peek test of the bots (bots must never peek: shuffle what a seat can't see and check its bot's move doesn't change, like tests/nopeek.js)${wordOnly.length ? `; ${wordOnly.slice(0, 3).join(', ')} only mention peeking` : ''}`);
  const browser = tests.filter(f => /chromium|playwright|helpers\.js|_util|H\.launch/.test(tread(f)));
  if (T('smoke.js')) add(PASS, 'tests/smoke.js');
  else add(browser.length ? WARN : FAIL, browser.length ? `no tests/smoke.js (browser tests exist: ${browser.slice(0, 4).join(', ')}${browser.length > 4 ? '…' : ''})` : 'no browser test at all');
  const saveT = tests.filter(f => /save/i.test(f));
  add(saveT.length ? PASS : WARN, saveT.length ? `save test: ${saveT.join(', ')}` : 'no save/continue test');
  const online = tests.filter(f => /online|two-tab|twoTab/i.test(f) || /newContext[\s\S]*newPage[\s\S]*newPage/.test(tread(f)));
  add(online.length ? PASS : WARN, online.length ? `online test: ${online.slice(0, 3).join(', ')}` : 'no two-tab online test file');
  return { status: worst(rs), notes };
}

export function runGame(dir, opt = {}) {
  dir = path.resolve(dir);
  const out = { game: path.basename(dir), checks: {} };
  const guard = (k, f) => { try { out.checks[k] = f(); } catch (e) { out.checks[k] = { status: FAIL, notes: [`✗ the check itself crashed: ${e.message}`] }; } };
  guard('unity', () => checkUnity(dir, opt));
  guard('kit', () => checkKit(dir));
  guard('explain', () => checkExplain(dir));
  guard('pacing', () => checkPacing(dir));
  guard('waiting', () => checkWaiting(dir));
  guard('steps', () => checkSteps(dir));
  guard('tests', () => checkTests(dir));
  return out;
}

function printGame(r) {
  console.log(`\n${r.game}`);
  for (const [k, c] of Object.entries(r.checks)) {
    console.log(`  ${c.status}  ${k}`);
    for (const n of c.notes) console.log(`        ${n}`);
  }
}

// ---------- CLI ----------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const args = process.argv.slice(2), flag = f => args.includes(f), pos = args.filter(a => !a.startsWith('--'));
  const opt = { quick: flag('--quick') };
  if (flag('--all')) {
    const root = path.resolve(pos[0] || '.');
    const games = fs.readdirSync(root).filter(g => fs.existsSync(path.join(root, g, 'index.html'))).sort();
    const rows = [];
    for (const g of games) { const r = runGame(path.join(root, g), opt); rows.push(r); if (!flag('--md') && !flag('--json')) printGame(r); }
    if (flag('--json')) console.log(JSON.stringify(rows, null, 1));
    else {
      const ks = ['unity', 'kit', 'explain', 'pacing', 'tests'];
      console.log('\n| Game | ' + ks.join(' | ') + ' |\n|---|' + ks.map(() => '---').join('|') + '|');
      for (const r of rows) console.log(`| ${r.game} | ${ks.map(k => r.checks[k].status + (k === 'explain' ? ` ${r.checks[k].score}/${r.checks[k].of}` : '')).join(' | ')} |`);
    }
    process.exit(rows.some(r => Object.values(r.checks).some(c => c.status === FAIL)) ? 1 : 0);
  } else {
    if (!pos[0]) { console.error('usage: node run-all.mjs <game-src-dir> [--json] [--quick] | --all <games-src-root> [--md]'); process.exit(2); }
    const r = runGame(pos[0], opt);
    if (flag('--json')) console.log(JSON.stringify(r, null, 1)); else printGame(r);
    process.exit(Object.values(r.checks).some(c => c.status === FAIL) ? 1 : 0);
  }
}
