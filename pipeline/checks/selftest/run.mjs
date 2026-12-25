#!/usr/bin/env node
// node pipeline/checks/selftest/run.mjs: proves every check catches what it is for, and passes what it should.
// fixtures/good is a tiny complete game (Pebbles) that passes every check. Each other case copies it to a temp folder,
// changes one thing, and says which checks must then PASS, WARN or FAIL (and a phrase the reason must contain).
// When a fresh reviewer finds a problem the checks missed, add a pattern to run-all.mjs AND a case here
// ("one pass, one fix, then get smarter").
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runGame } from '../run-all.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GOOD = path.join(HERE, 'fixtures', 'good');
const sub = (file, from, to) => ({ file, from, to });
const del = file => ({ file, del: true });
const put = (file, text) => ({ file, text });

const CASES = [
  { name: 'good game passes everything', edits: [], expect: { unity: 'PASS', kit: 'PASS', explain: 'PASS', pacing: 'PASS', waiting: 'PASS', steps: 'PASS', tests: 'PASS' } },
  // ---- f. waiting and g. steps: no step of making a game can be skipped quietly (Dec 24, 2026) ----
  { name: 'README without Waiting: FAIL', edits: [put('README.md', '# Pebbles\n')], expect: { waiting: ['FAIL', 'same time'] } },
  { name: 'Waiting with no numbers: FAIL', edits: [put('README.md', '# P\n\n## Waiting\n\nFine.\n')], expect: { waiting: ['FAIL', 'no numbers'] } },
  { name: 'a game with no turns may say so', edits: [put('README.md', '# P\n\n## Waiting\n\nReal time: nobody waits.\n')], expect: { waiting: 'PASS' } },
  { name: 'no STEPS.md: FAIL', edits: [del('STEPS.md')], expect: { steps: ['FAIL', 'no STEPS.md'] } },
  { name: 'a step left out: FAIL', edits: [sub('STEPS.md', '7. Less waiting:', '7. Something else:')], expect: { steps: ['FAIL', 'Less waiting: nothing written'] } },
  { name: 'a step the builder skipped: FAIL', edits: [sub('STEPS.md', 'done 2026-12-24, one round of 6 taps, 50% of them at once', 'skipped, not needed')], expect: { steps: ['FAIL', 'Less waiting'] } },
  { name: 'a bare "done" says nothing: FAIL', edits: [sub('STEPS.md', 'done 2026-12-24, one round of 6 taps, 50% of them at once', 'done')], expect: { steps: ['FAIL', 'Less waiting'] } },
  { name: 'the build cannot be left for later: FAIL', edits: [sub('STEPS.md', 'done 2026-12-24, plays start to finish', 'next')], expect: { steps: ['FAIL', 'Build'] } },
  { name: 'Andy dropped a step: PASS', edits: [sub('STEPS.md', 'done 2026-12-24, one round of 6 taps, 50% of them at once', 'dropped by Andy 2026-12-24, "not for this one"')], expect: { steps: 'PASS' } },
  // ---- a. unity ----
  { name: 'engine touches document when it loads', edits: [sub('engine.js', "'use strict';", "'use strict'; const title = document.title;")], expect: { unity: ['FAIL', 'bare JS context'] } },
  { name: 'engine uses require at load', edits: [sub('engine.js', "'use strict';", "'use strict'; const fs = require('fs');")], expect: { unity: ['FAIL', 'bare JS context'] } },
  { name: 'rules use Math.random (replay breaks)', edits: [sub('engine.js', 'roll: Math.floor(rnd(st) * 6) + 1', 'roll: Math.floor(Math.random() * 6) + 1')], expect: { unity: ['FAIL', 'replaying the action log gives a different state'] } },
  { name: 'Date.now in newGame (a clock game id): newGame(seed) must be the same twice', edits: [sub('engine.js', "const st = { v: 0,", "const st = { gid: o.seed + '-' + Date.now().toString(36), v: 0,")], expect: { unity: ['FAIL', 'newGame(seed) is not the same twice'] } },
  { name: 'state holds NaN', edits: [sub('engine.js', 'st.pile -= a.n;', 'st.pile -= a.n; st.avg = 0 / 0;')], expect: { unity: ['FAIL', 'not plain JSON'] } },
  { name: 'state holds a Map', edits: [sub('engine.js', 'st.pile -= a.n;', 'st.pile -= a.n; st.seen = new Map();')], expect: { unity: ['FAIL', 'not a plain object'] } },
  { name: 'state holds undefined fields (warn only)', edits: [sub('engine.js', 'st.pile -= a.n;', 'st.pile -= a.n; st.last = { pid, extra: undefined };')], expect: { unity: ['WARN', 'fields set to undefined'] } },
  { name: 'bot advances the game generator', edits: [sub('engine.js', 'const best = st.pile % 4;', 'rnd(st); const best = st.pile % 4;')], expect: { unity: ['FAIL', 'botAction changed the state'] } },
  { name: "bot's tie-break reads the dice to come (a copy of st.rng: no state change, still a peek)", edits: [sub('engine.js', '1 + ((st.v * 2654435761) >>> 0)', '1 + ((st.rng * 2654435761) >>> 0)')], expect: { unity: ['FAIL', 'depends on the dice still to come'] } },
  { name: 'bot hashes the starting seed (st.seed) for its coin: a peek too', edits: [sub('engine.js', '1 + ((st.v * 2654435761) >>> 0)', '1 + (((st.v ^ st.seed) * 2654435761) >>> 0)')], expect: { unity: ['FAIL', 'depends on the dice still to come'] } },
  { name: "bot's own coin from a separate bot seed in the state passes", edits: [sub('engine.js', "const st = { v: 0,", "const st = { botSeed: (o.seed * 7 + 1) | 0, v: 0,"), sub('engine.js', '1 + ((st.v * 2654435761) >>> 0)', '1 + (((st.v ^ st.botSeed) * 2654435761) >>> 0)')], expect: { unity: 'PASS' } },
  { name: 'locale-formatted money text kept in the state', edits: [sub('engine.js', 'st.pile -= a.n;', "st.pile -= a.n; st.note = 'Paid $' + (1000 * a.n).toLocaleString();")], expect: { unity: ['FAIL', 'locale-formatted text in the state'] } },
  { name: 'locale formatting in the rules that never reaches the state (warn only)', edits: [sub('engine.js', 'st.pile -= a.n;', 'st.pile -= a.n; const shown = (1000).toLocaleString(); if (!shown) st.pile = 0;')], expect: { unity: ['WARN', 'locale-dependent'] } },
  { name: 'a plain-number money token in the state is fine', edits: [sub('engine.js', 'st.pile -= a.n;', "st.pile -= a.n; st.note = 'Paid {$' + 1000 * a.n + '}';")], expect: { unity: 'PASS' } },
  { name: 'a generator in the rules (warn)', edits: [sub('engine.js', "'use strict';", "'use strict'; function* ids() { let i = 0; while (true) yield i++; }")], expect: { unity: ['WARN', 'generators'] } },
  { name: 'API missing botAction', edits: [sub('api.js', 'botAction: (st, pid) => E.botAction(st, pid),', '')], expect: { unity: ['FAIL', 'missing botAction'] } },
  { name: 'no api.js and no shim', edits: [del('api.js')], expect: { unity: ['FAIL', 'no api.js'] } },
  // ---- b. kit ----
  { name: 'secret key as the config value', edits: [sub('config.js', "supabaseAnonKey: '',", "supabaseAnonKey: 'sb_secret_0123456789abcdef',")], expect: { kit: ['FAIL', 'SECRET KEY'] } },
  { name: 'secret key pasted in a doc', edits: [put('NOTES.md', 'key: sb_secret_AbCdEfGh12345678\n')], expect: { kit: ['FAIL', 'SECRET KEY'] } },
  { name: 'the config comment naming sb_secret is fine', edits: [], expect: { kit: 'PASS' } },
  { name: 'no whoMoves hook', edits: [sub('ui.js', 'GameSave.whoMoves = doc => [];', '')], expect: { kit: ['FAIL', 'whoMoves'] } },
  { name: 'save.js missing', edits: [del('save.js')], expect: { kit: ['FAIL', 'save.js missing'] } },
  { name: 'art opted in with an empty manifest passes', edits: [put('art.js', '/* Game Shelf kit: art.js */\n'), put('art/manifest.json', '{}\n'), sub('index.html', '<script src="save.js"></script>', '<script src="save.js"></script><script src="art.js"></script>')], expect: { kit: 'PASS' } },
  { name: 'art.js copied in but not loaded', edits: [put('art.js', '/* Game Shelf kit: art.js */\n'), put('art/manifest.json', '{}\n')], expect: { kit: ['FAIL', 'art.js is in the folder but not loaded'] } },
  { name: 'art manifest lists a picture whose file is missing', edits: [put('art.js', '/* Game Shelf kit: art.js */\n'), put('art/manifest.json', '{"plane-a": "plane-a.png"}\n'), sub('index.html', '<script src="save.js"></script>', '<script src="save.js"></script><script src="art.js"></script>')], expect: { kit: ['FAIL', 'files are missing: plane-a'] } },
  { name: "a game's own drawing code named art.js is not the kit hook: no manifest needed", edits: [put('art.js', '/* Pebbles: the artwork, drawn in code */\n'), sub('index.html', '<script src="save.js"></script>', '<script src="save.js"></script><script src="art.js"></script>')], expect: { kit: ['PASS', "the game's own drawing code"] } },
  { name: 'art.js loaded with no manifest: WARN', edits: [put('art.js', '/* Game Shelf kit: art.js */\n'), sub('index.html', '<script src="save.js"></script>', '<script src="save.js"></script><script src="art.js"></script>')], expect: { kit: ['WARN', 'no art/manifest.json'] } },
  { name: 'save.js not loaded', edits: [sub('index.html', '<script src="save.js"></script>', '')], expect: { kit: ['FAIL', 'not loaded'] } },
  // ---- c. explain (warning only, never a fail) ----
  { name: 'no tour, advice, cards, intents or checklist: WARN not FAIL', edits: [put('ui.js', "GameSave.whoMoves = doc => [];\nSaves.mountContinue(document.body, {});\nSaves.pauseSheet({});\nconst settings = { 'Fast bots': false }; const skip = 'Skip';\n"), del('tests/explain.js')], expect: { explain: ['WARN', 'no guided first-game tour'], kit: 'PASS' } },
  { name: 'a single "intent" pacing beat is not a hover intent', edits: [sub('ui.js', 'return piece.intents;', 'return piece.intent;')], expect: { explain: ['WARN', 'no intents'] } },
  { name: 'a "Next Hive turn:" card line counts as intents', edits: [sub('ui.js', 'return piece.intents;', "return 'Next Hive turn: claws the wall';")], expect: { explain: 'PASS' } },
  { name: 'a feature named only in a comment does not count', edits: [put('ui.js', "GameSave.whoMoves = doc => [];\nSaves.mountContinue(document.body, {});\nSaves.pauseSheet({});\n// TODO: TOUR, advice 💡, intents, checklist\nconst settings = { 'Fast bots': false }; const skip = 'Skip';\n")], expect: { explain: ['WARN', 'no guided first-game tour'] } },
  { name: 'no Why? on choices: WARN', edits: [sub('ui.js', 'Why?', 'Info')], expect: { explain: ['WARN', 'no Why?'] } },
  { name: 'no explain test: WARN', edits: [del('tests/explain.js')], expect: { explain: ['WARN', 'no explain-itself test'] } },
  // ---- e. pacing (warning only) ----
  { name: 'no pacing test or Fast bots: WARN', edits: [del('tests/pacing-test.js'), sub('ui.js', "'Fast bots'", "'quick'")], expect: { pacing: ['WARN', 'Fast bots'] } },
  { name: '"Bots: fast" counts as a Fast bots setting', edits: [sub('ui.js', "'Fast bots'", "'Bots: fast'")], expect: { pacing: 'PASS' } },
  // ---- d. tests ----
  { name: 'no sim', edits: [del('tests/sim.js')], expect: { tests: ['FAIL', 'no tests/sim.js'] } },
  { name: 'hidden information and no no-peek test', edits: [del('tests/nopeek.js')], expect: { tests: ['FAIL', 'no no-peek test'] } },
  { name: 'no hidden information: no-peek test not needed', edits: [del('tests/nopeek.js'), sub('api.js', 'hidden: true', 'hidden: false')], expect: { tests: 'PASS' } },
  { name: 'the word "peek" in a comment is not a no-peek test', edits: [put('tests/nopeek.js', '// TODO: bots never peek\n')], expect: { tests: ['FAIL', 'no no-peek test of the bots'] } },
  { name: 'a CSS ".peek" class is not a no-peek test', edits: [del('tests/nopeek.js'), put('tests/ui-check.js', "const sheet = document.querySelector('.overlay:not(.peek)');\n")], expect: { tests: ['FAIL', 'only mention peeking'] } },
  { name: 'shuffling for the advice line only (the bot just plays on) is not a bot no-peek test', edits: [del('tests/nopeek.js'), put('tests/advice.js', "// no peeking: the advice reads only the seat's view\nlet same = 0;\nconst s2 = shuffleHidden(st, 0); if (H.advice(s2) === H.advice(st)) same++;\nst = PB.apply(st, st.turn, PB.botAction(st, st.turn));\n")], expect: { tests: ['FAIL', 'no no-peek test of the bots'] } },
  { name: 'a copy used only to play the bots forward is not a no-peek test', edits: [del('tests/nopeek.js'), put('tests/ahead.js', "// look ahead (no peeking here)\nconst s = JSON.parse(JSON.stringify(st)); while (s.turn !== 0) Object.assign(s, PB.apply(s, s.turn, PB.botAction(s, s.turn)));\n")], expect: { tests: ['FAIL', 'no no-peek test of the bots'] } },
  { name: 'the sim asks the bot again on a shuffled state: counts', edits: [del('tests/nopeek.js'), put('tests/sim.js', "// sim\nconst b = PB.botAction(shuffleHidden(st, pid), pid); if (b.n !== a.n) peeks++;\n")], expect: { tests: 'PASS' } },
  { name: 'a changed copy given to the bot, answers compared: counts', edits: [del('tests/nopeek.js'), put('tests/sim.js', "// peek check: hide the dice elsewhere, a fair bot plays the same\nconst alt = clone(st); alt.rng = 5;\nif (JSON.stringify(PB.botAction(alt, 0)) !== JSON.stringify(a)) fail('bot peeked');\n")], expect: { tests: 'PASS' } },
  { name: 'a device test that counts peeks: counts', edits: [del('tests/nopeek.js'), put('tests/vs-rules.js', "// what each device holds\nif (gangData.includes(secret)) peek.gang++;\n")], expect: { tests: 'PASS' } },
  { name: 'no smoke but other browser tests: WARN', edits: [del('tests/smoke.js')], expect: { tests: ['WARN', 'no tests/smoke.js'] } },
  { name: 'no browser test at all', edits: [del('tests/smoke.js'), del('tests/online.js'), del('tests/save-test.js'), del('tests/explain.js'), del('tests/pacing-test.js'), put('tests/sim.js', '// sim\n'), put('tests/nopeek.js', '// peek\n')], expect: { tests: ['FAIL', 'no browser test'] } }
];

let fails = 0;
for (const c of CASES) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pipeline-selftest-'));
  fs.cpSync(GOOD, dir, { recursive: true });
  for (const e of c.edits) {
    const p = path.join(dir, e.file);
    if (e.del) fs.rmSync(p);
    else if (e.text != null) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, e.text); }
    else { const t = fs.readFileSync(p, 'utf8'); if (!t.includes(e.from)) throw new Error(`case "${c.name}": "${e.from}" not in ${e.file}`); fs.writeFileSync(p, t.replace(e.from, () => e.to)); } // literal: a "$" in the new text stays a "$"
  }
  const r = runGame(dir, { quick: true });
  for (const [k, want] of Object.entries(c.expect)) {
    const [status, phrase] = Array.isArray(want) ? want : [want, null], got = r.checks[k];
    const okStatus = got.status === status, okPhrase = !phrase || got.notes.some(n => n.includes(phrase));
    if (okStatus && okPhrase) console.log(`ok    ${c.name}: ${k} ${status}`);
    else { fails++; console.log(`FAIL  ${c.name}: ${k} wanted ${status}${phrase ? ` with "${phrase}"` : ''}, got ${got.status}\n        ${got.notes.join('\n        ')}`); }
  }
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log(fails ? `\n${fails} self-test(s) failed` : `\nall ${CASES.length} self-test cases pass`);
process.exit(fails ? 1 : 0);
