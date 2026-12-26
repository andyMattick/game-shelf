// node .github/own-games.test.mjs
import { readFileSync } from 'node:fs';
import { judge } from './own-games.mjs';
const o = JSON.parse(readFileSync(new URL('./owners.json', import.meta.url), 'utf8')), J = 'Mattick4-prog', L = 'game-shelf/games/lanternmoor/', f = (...a) => a.map(filename => ({ filename }));
let bad = 0; const t = (want, who, files, m, count = files.length, odd) => { const ok = !judge(o, who, files, count, odd).length === want; console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) bad++; };
t(true, J, f(L + 'data.js', 'game-shelf/games/castle-siege/rules.js', 'game-shelf/covers/lanternmoor.jpg', 'games-src/lanternmoor/tests/a.js'), 'Justin changes his two games, their sources and covers');
t(true, J.toLowerCase(), f(L + 'data.js'), 'capitals in the name do not matter');
for (const p of ['game-shelf/games/cryonation/ui.js', 'game-shelf/games.js', 'game-shelf/updates.js', 'game-shelf/config.js', 'game-shelf/games/lanternmoor-2/x.js', 'game-shelf/games/lanternmoor', 'game-shelf/covers/cryonation.jpg', '.github/owners.json', '.github/workflows/own-games.yml', 'README.md']) t(false, J, f(L + 'data.js', p), 'Justin may not change ' + p);
// Dec 26, 2026: Justin's eight new games (#173 to #180) send only their own folder, like #173's file list
for (const id of ['ten-lands', 'wildhearth', 'mini-golf-playorama', 'block-brawlers', 'doodle-clash', 'car-fall', 'archer-ragdoll', 'sea-ship']) t(true, J, f(...['README.md', 'index.html', 'config.js', 'save.js', 'babylon.license.txt'].map(n => `game-shelf/games/${id}/${n}`), `game-shelf/covers/${id}.jpg`), `Justin sends his new game ${id}`);
// Dec 26, 2026: Neoterica (#200, a folder with js/, css/ and a cover) and Art Shop (#201, one file)
t(true, J, f(...['README.md', 'SHELF-ENTRY.md', 'config.js', 'index.html', 'css/style.css', 'js/catalog/core.js'].map(n => `game-shelf/games/neoterica/${n}`), 'game-shelf/covers/neoterica.jpg'), 'Justin sends his new game neoterica');
t(true, J, f('game-shelf/games/art-shop/README.md', 'game-shelf/games/art-shop/index.html'), 'Justin sends his new game art-shop');
t(false, J, [{ filename: L + 'a.js', previous_filename: 'game-shelf/games/cryonation/a.js' }], 'moving a file out of another game');
t(false, J, f(L + 'a.js'), 'files GitHub did not list', 3001); t(false, J, [], 'an empty list', 0); t(false, J, f(L + 'a.js'), 'a link in his folder', 1, [L + 'a.js']);
t(false, 'stranger', f(L + 'a.js'), 'somebody who is not on the list'); t(false, '', f(L + 'a.js'), 'no author'); t(false, 'constructor', f(L + 'a.js'), 'a trick name'); t(true, 'andyMattick', f('game-shelf/games.js'), 'the owner changes anything');
process.exit(bad ? 1 : 0);
