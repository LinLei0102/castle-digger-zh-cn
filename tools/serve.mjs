import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const GAME_PORT = Number(process.env.GAME_PORT ?? 8099);
const DIST_PORT = Number(process.env.DIST_PORT ?? 8098);
const ROOTS = { [GAME_PORT]: '_upstream', [DIST_PORT]: 'dist' };
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'
};

for (const [port, root] of Object.entries(ROOTS)) {
  http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const rel = url === '/' ? 'index.html' : url.replace(/^\/+/, '');
    const file = path.join(root, rel);
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('missing ' + url); return; }
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store'
      });
      res.end(data);
    });
  }).listen(Number(port), '127.0.0.1', () => console.log('listening ' + port + ' -> ' + root));
}
