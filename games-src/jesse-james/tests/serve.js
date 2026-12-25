// The browser tests serve the game folder themselves (or use JJ_URL): require('./serve.js').url is the page's address.
// With ?flat=1 the flat map's background is painted coarse (3 dots a unit, not 30): it takes seconds a page otherwise and
// no test looks at it. Everything drawn on it (stops, riders, labels) is untouched.
// The server starts at require time on a port of its own (by process id, so tests side by side don't meet) and doesn't keep node alive.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
let url = process.env.JJ_URL;
if (!url) {
  const port = +process.env.JJ_PORT || 12000 + (process.pid % 20000);
  const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f.replace(/^\/jesse-james/, '')); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } if (path.basename(fp) === 'render3d.js' && /[?&]flat=1/.test(q.headers.referer || '')) d = String(d).replace('const S = 30; flatImg', 'const S = 3; flatImg'); r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); });
  srv.listen(port, '127.0.0.1'); srv.unref();
  url = `http://127.0.0.1:${port}/jesse-james/index.html`;
}
module.exports = { url };
