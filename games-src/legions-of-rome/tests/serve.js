// The browser tests can serve the game folder themselves: require('./serve.js').url is the page's address.
// LR_URL names a server that is already running (the older tests default to :8800); LR_PORT picks the port.
// Run alone (`node tests/serve.js 8800`) it stays up and serves every test in this folder.
// Required from a test, the server starts on a port of its own (by process id, so tests side by side don't meet)
// and doesn't keep node alive.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const alone = require.main === module;
let url = alone ? null : process.env.LR_URL;
if (!url) {
  const port = +(alone && process.argv[2]) || +process.env.LR_PORT || 12000 + (process.pid % 20000);
  const srv = http.createServer((q, r) => {
    let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
    const fp = path.join(ROOT, f.replace(/^\/legions-of-rome/, '')); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(d); });
  });
  srv.listen(port, '127.0.0.1'); if (!alone) srv.unref();
  url = `http://127.0.0.1:${port}/legions-of-rome/index.html`;
  if (alone) console.log(url);
}
module.exports = { url };
