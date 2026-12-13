// Local preview: http://localhost:4322/tachshov-tov/
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
const BASE = '/tachshov-tov/', root = path.resolve('dist');
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.xml': 'application/xml' };
createServer((q, r) => {
  let p; try { p = decodeURIComponent(q.url.split('?')[0]); } catch { p = ''; }
  if (p === '/') { r.writeHead(302, { location: BASE }); return r.end(); }
  let f = p.startsWith(BASE) ? path.resolve(root, p.slice(BASE.length)) : ''; if (f && existsSync(f) && statSync(f).isDirectory()) f = path.join(f, 'index.html');
  const ok = f && f.startsWith(root + path.sep) && existsSync(f); if (!ok) f = path.join(root, '404.html');
  r.writeHead(ok ? 200 : 404, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(readFileSync(f));
}).listen(4322, '127.0.0.1', () => console.log('http://localhost:4322' + BASE));
