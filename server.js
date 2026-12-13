'use strict';
/*
 * Run QuizSpark on your own computer: `node server.js`, then open http://localhost:4210
 * Online, Vercel serves the public/ folder itself and runs api/index.js for /api/... calls.
 * Both use the same code in lib/app.js.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { handleApi } = require('./lib/app');

const PORT = Number(process.env.PORT) || 4210;
const PUB = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json',
};

function serveStatic(req, res, pathname) {
  let p = pathname === '/' ? '/index.html' : pathname;
  if (!path.extname(p)) p += '.html';
  const file = path.join(PUB, path.normalize(p));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) {
      return fs.readFile(path.join(PUB, '404.html'), (e2, d2) => { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(e2 ? 'Not found' : d2); });
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  });
}

http.createServer((req, res) => {
  const pathname = (() => { try { return decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { return '/'; } })();
  if (pathname.startsWith('/api/')) return handleApi(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveStatic(req, res, pathname);
}).listen(PORT, () => console.log(`QuizSpark is running at http://localhost:${PORT}`));
