// Own games only: fails a pull request that touches anything outside its author's games (owners.json).
// It reads the LIST of changed files from GitHub and never downloads or runs the pull request's code. Anything it can't be sure of fails.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// files: [{ filename, previous_filename }], count: how many GitHub says there are, odd: paths that are links or submodules. Returns the problems.
export function judge(owners, author, files, count, odd = []) {
  const same = a => a.toLowerCase() === String(author || '').toLowerCase();
  if (owners.all.some(same)) return [];
  const who = Object.keys(owners.games).find(same), ids = who ? owners.games[who] : [];
  if (!ids.length) return [`${author || 'Nobody'} is not in .github/owners.json, so this needs the owner.`];
  if (!files.length || files.length !== count) return [`GitHub listed ${files.length} of ${count} changed files, so this can't be checked. Send it in smaller parts.`];
  const mine = f => ids.some(id => f.startsWith(`game-shelf/games/${id}/`) || f.startsWith(`games-src/${id}/`) || f === `game-shelf/covers/${id}.jpg`);
  const bad = new Set(files.flatMap(f => [f.filename, f.previous_filename]).filter(f => f && !mine(f)));
  return [...[...bad].map(f => `${f} is not part of ${ids.join(' or ')}.`), ...odd.filter(mine).map(f => `${f} is a link to somewhere else. Use a real file.`)];
}

async function main() {
  const { REPO, PR, AUTHOR, HEAD, COUNT, GH_TOKEN } = process.env, owners = JSON.parse(readFileSync(new URL('./owners.json', import.meta.url), 'utf8'));
  const get = async p => { const r = await fetch(`https://api.github.com/repos/${REPO}/${p}`, { headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: 'application/vnd.github+json' } }); if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${p}`); return r.json(); };
  const files = []; for (let page = 1; page <= 30; page++) { const l = await get(`pulls/${PR}/files?per_page=100&page=${page}`); files.push(...l); if (l.length < 100) break; }
  const tree = await get(`git/trees/${HEAD}?recursive=1`); if (tree.truncated) throw new Error('The file tree is too big to check.');
  const odd = tree.tree.filter(t => t.mode === '120000' || t.mode === '160000').map(t => t.path), bad = judge(owners, AUTHOR, files, +COUNT, odd);
  for (const b of bad) console.log(`::error::${b.replace(/[\r\n%]/g, ' ')}`);
  if (bad.length) { console.log('You can only change your own games here. See CONTRIBUTING.md.'); process.exit(1); }
  console.log(`OK: ${files.length} files, all ${AUTHOR}'s to change.`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(e => { console.log(`::error::${e.message}`); process.exit(1); });
