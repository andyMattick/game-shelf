// The tool that adds new games to updates.js must never change what is already there.  node game-shelf/tools/test-whats-new.mjs
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const tools = dirname(fileURLToPath(import.meta.url)), file = join(tools, '..', 'updates.js'), before = readFileSync(file, 'utf8');
const read = t => { global.window = {}; eval(t); return window; };
let bad = 0;
try {
  const a = read(before), gone = 'pinwheel'; // one game loses its entry, as a new one has none
  const cut = { u: { ...a.ARCADE_UPDATES }, v: { ...a.ARCADE_VERSIONS } }; delete cut.u[gone]; delete cut.v[gone];
  writeFileSync(file, 'window.ARCADE_UPDATES = ' + JSON.stringify(cut.u) + ';window.ARCADE_VERSIONS = ' + JSON.stringify(cut.v) + ';');
  execSync('node ' + JSON.stringify(join(tools, 'whats-new.mjs')), { stdio: 'ignore' });
  const b = read(readFileSync(file, 'utf8'));
  for (const id of Object.keys(cut.u)) if (JSON.stringify(cut.u[id]) !== JSON.stringify(b.ARCADE_UPDATES[id]) || cut.v[id] !== b.ARCADE_VERSIONS[id]) { bad++; console.log('FAIL the tool changed the news or version of ' + id); }
  if (!b.ARCADE_UPDATES[gone] || !b.ARCADE_VERSIONS[gone]) { bad++; console.log('FAIL a game without news was not added'); }
} finally { writeFileSync(file, before); }
console.log(bad ? 'FAIL: ' + bad : 'ok: the tool only adds'); process.exit(bad ? 1 : 0);
