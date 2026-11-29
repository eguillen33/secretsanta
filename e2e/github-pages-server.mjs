// Serves dist/ the way GitHub Pages serves a project site: static files only,
// no SPA rewrite. Unknown paths get 404.html (if present) with a 404 status.
// Usage: node e2e/github-pages-server.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const port = Number(process.argv[2] ?? 4173);
const base = '/secretsanta/';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

function send(res, status, file, headers = {}) {
  res.writeHead(status, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', ...headers });
  fs.createReadStream(file).pipe(res);
}

function notFound(res) {
  const custom = path.join(root, '404.html');
  if (fs.existsSync(custom)) {
    send(res, 404, custom);
  } else {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><title>Page not found · GitHub Pages</title><h1>404</h1>');
  }
}

http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return notFound(res);
  }

  if (pathname === base.slice(0, -1)) {
    res.writeHead(301, { location: base + url.search });
    return res.end();
  }
  if (!pathname.startsWith(base)) return notFound(res);

  let file = path.join(root, pathname.slice(base.length));
  if (!file.startsWith(root)) return notFound(res);

  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!pathname.endsWith('/')) {
      res.writeHead(301, { location: pathname + '/' + url.search });
      return res.end();
    }
    file = path.join(file, 'index.html');
  }

  if (fs.existsSync(file) && fs.statSync(file).isFile()) return send(res, 200, file);
  return notFound(res);
}).listen(port, () => {
  console.log(`GitHub Pages-like server on http://localhost:${port}${base}`);
});
