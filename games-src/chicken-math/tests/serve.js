// A static server for this game alone, on a free port: the browser checks start it themselves.
// const { serve } = require('./serve'); const srv = await serve(); … srv.url … srv.close()
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.GAME ? path.resolve(process.env.GAME) : path.join(__dirname, '..'),   // GAME=<folder> serves another copy
   TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
      if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(fs.readFileSync(f));
    });
    s.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/index.html`, close: () => s.close() }));
  });
}
module.exports = { serve };
