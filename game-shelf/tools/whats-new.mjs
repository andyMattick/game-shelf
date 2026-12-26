// Builds updates.js for the shelf: for each game, the date it last changed and its recent changes, read from git history.
// Run from the repo root before committing a game update:  node game-shelf/tools/whats-new.mjs
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const shelf = join(dirname(fileURLToPath(import.meta.url)), '..');
global.window = {}; eval(readFileSync(join(shelf, 'games.js'), 'utf8'));
const games = window.ARCADE_GAMES.filter(g => !g.soon);
const short = n => n.replace(/\s*\(.*\)$/, '');
const alias = n => [short(n), short(n).split(' ')[0]];
const names = games.flatMap(g => alias(g.name));
const out = {}, vers = {};
for (const g of games) {
  const mineN = alias(g.name);
  let log = '';
  try { log = execSync(`git log --no-merges --date=short --format=%ad%x09%s -- "games/${g.id}"`, { cwd: shelf, encoding: 'utf8' }); } catch (e) { continue; }
  // version: one per change that reached main (each merged update), plus this branch's own commits
  try { const n = execSync(`git log --first-parent --format=%h -- "games/${g.id}"`, { cwd: shelf, encoding: 'utf8' }).split('\n').filter(Boolean).length; if (n) vers[g.id] = n; } catch (e) { /* no history */ }
  const items = [];
  for (const line of log.split('\n').filter(Boolean)) {
    const [date, ...rest] = line.split('\t'); let s = rest.join('\t').trim();
    // a commit about several games: keep only the part about this one
    const parts = s.split(/(?<=[.;])\s+(?=[A-Z][\w' ]+: )/);
    const mine = parts.find(p => mineN.some(n => p.startsWith(n + ':')));
    if (mine) s = mine;
    else if (names.some(n => !mineN.includes(n) && s.includes(n + ':'))) continue;
    else if (/^(Add every|Cleanup|Walkthroughs|WIP)/.test(s)) continue;
    for (const n of mineN) if (s.startsWith(n + ':')) s = s.slice(n.length + 1).trim();
    // a contributor's first pull request is titled "New game: <id> (waiting for a shelf place)"
    s = s.replace(/^New game: [\w-]+ \(waiting for a shelf place\)$/, 'Added to the shelf')
     .replace(/^Add [A-Z][\w' ]+?: /, 'Added to the shelf: ').replace(/[.;]\s*$/, '');
    if (!s) continue;
    s = s[0].toUpperCase() + s.slice(1);
    if (items.length && items[items.length - 1].text === s) continue;
    items.push({ date, text: s });
    if (items.length >= 8) break;
  }
  if (items.length) out[g.id] = items;
}
writeFileSync(join(shelf, 'updates.js'), '/* Made by tools/whats-new.mjs from git history: each game\'s recent changes, newest first. Don\'t edit by hand. */\nwindow.ARCADE_UPDATES = ' + JSON.stringify(out, null, 1) + ';\n/* Version: how many updates each game has had on the shelf (v1 = the first). */\nwindow.ARCADE_VERSIONS = ' + JSON.stringify(vers) + ';\n');
console.log(Object.keys(out).length + ' games');
