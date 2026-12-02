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
  { name: 'good game passes everything', edits: [], expect: { unity: 'PASS', kit: 'PASS', explain: 'PASS', pacing: 'PASS', tests: 'PASS' } },
  // ---- a. unity ----
  { name: 'engine touches document when it loads', edits: [sub('engine.js', "'use strict';", "'use strict'; const title = document.title;")], expect: { unity: ['FAIL', 'bare JS context'] } },
  { name: 'engine uses require at load', edits: [sub('engine.js', "'use strict';", "'use strict'; const fs = require('fs');")], expect: { unity: ['FAIL', 'bare JS context'] } },
  { name: 'rules use Math.random (replay breaks)', edits: [sub('engine.js', 'roll: Math.floor(rnd(st) * 6) + 1', 'roll: Math.floor(Math.random() * 6) + 1')], expect: { unity: ['FAIL', 'replaying the action log gives a different state'] } },
  { name: 'Date.now in newGame only (warn, replay from initial state still exact)', edits: [sub('engine.js', "const st = { v: 0,", "const st = { made: Date.now(), v: 0,")], expect: { unity: ['WARN', 'newGame(seed) is not the same twice'] } },
  { name: 'state holds NaN', edits: [sub('engine.js', 'st.pile -= a.n;', 'st.pile -= a.n; st.avg = 0 / 0;')], expect: { unity: ['FAIL', 'not plain JSON'] } },
  { name: 'state holds a Map', edits: [sub('engine.js', 'st.pile -= a.n;', 'st.pile -= a.n; st.seen = new Map();')], expect: { unity: ['FAIL', 'not a plain object'] } },
  { name: 'state holds undefined fields (warn only)', edits: [sub('engine.js', 'st.pile -= a.n;', 'st.pile -= a.n; st.last = { pid, extra: undefined };')], expect: { unity: ['WARN', 'fields set to undefined'] } },
  { name: 'bot advances the game generator', edits: [sub('engine.js', 'const best = st.pile % 4;', 'rnd(st); const best = st.pile % 4;')], expect: { unity: ['FAIL', 'botAction changed the state'] } },
  { name: 'locale-dependent text in the rules (warn)', edits: [sub('engine.js', 'st.pile -= a.n;', 'st.pile -= a.n; st.note = (1000).toLocaleString();')], expect: { unity: ['WARN', 'locale-dependent'] } },
  { name: 'a generator in the rules (warn)', edits: [sub('engine.js', "'use strict';", "'use strict'; function* ids() { let i = 0; while (true) yield i++; }")], expect: { unity: ['WARN', 'generators'] } },
  { name: 'API missing botAction', edits: [sub('api.js', 'botAction: (st, pid) => E.botAction(st, pid),', '')], expect: { unity: ['FAIL', 'missing botAction'] } },
  { name: 'no api.js and no shim', edits: [del('api.js')], expect: { unity: ['FAIL', 'no api.js'] } },
  // ---- b. kit ----
  { name: 'secret key as the config value', edits: [sub('config.js', "supabaseAnonKey: '',", "supabaseAnonKey: 'sb_secret_0123456789abcdef',")], expect: { kit: ['FAIL', 'SECRET KEY'] } },
  { name: 'secret key pasted in a doc', edits: [put('NOTES.md', 'key: sb_secret_AbCdEfGh12345678\n')], expect: { kit: ['FAIL', 'SECRET KEY'] } },
  { name: 'the config comment naming sb_secret is fine', edits: [], expect: { kit: 'PASS' } },
  { name: 'no whoMoves hook', edits: [sub('ui.js', 'GameSave.whoMoves = doc => [];', '')], expect: { kit: ['FAIL', 'whoMoves'] } },
  { name: 'save.js missing', edits: [del('save.js')], expect: { kit: ['FAIL', 'save.js missing'] } },
  { name: 'save.js not loaded', edits: [sub('index.html', '<script src="save.js"></script>', '')], expect: { kit: ['FAIL', 'not loaded'] } },
  // ---- c. explain (warning only, never a fail) ----
  { name: 'no tour, advice, cards, intents or checklist: WARN not FAIL', edits: [put('ui.js', "GameSave.whoMoves = doc => [];\nSaves.mountContinue(document.body, {});\nSaves.pauseSheet({});\nconst settings = { 'Fast bots': false }; const skip = 'Skip';\n"), del('tests/explain.js')], expect: { explain: ['WARN', 'no guided first-game tour'], kit: 'PASS' } },
  { name: 'a single "intent" pacing beat is not a hover intent', edits: [sub('ui.js', 'return piece.intents;', 'return piece.intent;')], expect: { explain: ['WARN', 'no intents'] } },
  { name: 'a "Next Hive turn:" card line counts as intents', edits: [sub('ui.js', 'return piece.intents;', "return 'Next Hive turn: claws the wall';")], expect: { explain: 'PASS' } },
  { name: 'a feature named only in a comment does not count', edits: [put('ui.js', "GameSave.whoMoves = doc => [];\nSaves.mountContinue(document.body, {});\nSaves.pauseSheet({});\n// TODO: TOUR, advice 💡, intents, checklist\nconst settings = { 'Fast bots': false }; const skip = 'Skip';\n")], expect: { explain: ['WARN', 'no guided first-game tour'] } },
  { name: 'no explain test: WARN', edits: [del('tests/explain.js')], expect: { explain: ['WARN', 'no explain-itself test'] } },
  // ---- e. pacing (warning only) ----
  { name: 'no pacing test or Fast bots: WARN', edits: [del('tests/pacing-test.js'), sub('ui.js', "'Fast bots'", "'quick'")], expect: { pacing: ['WARN', 'Fast bots'] } },
  { name: '"Bots: fast" counts as a Fast bots setting', edits: [sub('ui.js', "'Fast bots'", "'Bots: fast'")], expect: { pacing: 'PASS' } },
  // ---- d. tests ----
  { name: 'no sim', edits: [del('tests/sim.js')], expect: { tests: ['FAIL', 'no tests/sim.js'] } },
  { name: 'hidden information and no no-peek test', edits: [del('tests/nopeek.js')], expect: { tests: ['FAIL', 'no no-peek test'] } },
  { name: 'no hidden information: no-peek test not needed', edits: [del('tests/nopeek.js'), sub('api.js', 'hidden: true', 'hidden: false')], expect: { tests: 'PASS' } },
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
    else if (e.text != null) fs.writeFileSync(p, e.text);
    else { const t = fs.readFileSync(p, 'utf8'); if (!t.includes(e.from)) throw new Error(`case "${c.name}": "${e.from}" not in ${e.file}`); fs.writeFileSync(p, t.replace(e.from, e.to)); }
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
