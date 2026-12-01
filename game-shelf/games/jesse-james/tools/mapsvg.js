// node tools/mapsvg.js out.png : a quick flat picture of the board for checking the map
const M = require('../map.js'), sharp = require(require('child_process').execSync('npm root -g').toString().trim() + '/sharp');
const k = 4, S = Object.fromEntries(M.stops.map(s => [s.id, s]));
let o = `<svg xmlns="http://www.w3.org/2000/svg" width="${M.W * k}" height="${M.H * k}"><rect width="100%" height="100%" fill="#e8dcb8"/>`;
for (const r of M.rivers) o += `<polyline fill="none" stroke="#4a8ab0" stroke-width="${r.w * 4}" points="${r.pts.map(p => p.map(v => v * k).join(',')).join(' ')}"/>`;
const ln = (e, c, w, d) => { for (const [a, b] of M.edges[e]) o += `<line x1="${S[a].x * k}" y1="${S[a].y * k}" x2="${S[b].x * k}" y2="${S[b].y * k}" stroke="${c}" stroke-width="${w}" ${d ? 'stroke-dasharray="6,4"' : ''}/>`; };
ln('h', '#b08a3a', 2); ln('s', '#3a8a3a', 4); ln('t', '#c02a2a', 6); ln('r', '#1a4a9a', 5, 1);
for (const s of M.stops) { o += `<circle cx="${s.x * k}" cy="${s.y * k}" r="${s.town ? 11 : 8}" fill="${s.hideout ? '#222' : s.bank ? '#e0b020' : s.store ? '#c070c0' : s.stables ? '#8a5a2a' : '#fff'}" stroke="#000"/><text x="${s.x * k}" y="${s.y * k + 4}" font-size="10" text-anchor="middle" fill="${s.hideout ? '#fff' : '#000'}">${s.id}</text>`; if (s.town) o += `<text x="${s.x * k + 12}" y="${s.y * k - 8}" font-size="12">${s.name}</text>`; }
o += '</svg>';
sharp(Buffer.from(o)).png().toFile(process.argv[2] || '/tmp/map.png').then(() => console.log('ok'));
