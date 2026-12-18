// The browser tests serve the game folder themselves (or use JJ_URL): require('./serve.js').url is the page's address.
// The server starts at require time on a free-ish port and doesn't keep node alive.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
let url = process.env.JJ_URL;
if (!url) {
  const port = +process.env.JJ_PORT || 8811 + (process.pid % 150);
  const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f.replace(/^\/jesse-james/, '')); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); });
  srv.listen(port, '127.0.0.1'); srv.unref();
  url = `http://127.0.0.1:${port}/jesse-james/index.html`;
}
module.exports = { url };
