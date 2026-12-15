import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { createApi } from './api.js';
import { openDatabase } from './database.js';

const dist = new URL('../dist/', import.meta.url);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};
const hash = value => createHash('sha256').update(value).digest();

export function createProductionHandler(db, password) {
  const api = createApi(db);
  const expected = password ? hash('linden:' + password) : null;
  return async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (path === '/healthz' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('ok');
      }
      const apiRequest = path.startsWith('/api/');
      const publicApi =
        (req.method === 'GET' && path === '/api/tenants') ||
        (req.method === 'POST' && path === '/api/submissions');
      if (expected && apiRequest && !publicApi) {
        const authorization = req.headers.authorization || '';
        const encoded = authorization.match(/^Basic ([A-Za-z0-9+/=]+)$/i)?.[1];
        const supplied = encoded ? Buffer.from(encoded, 'base64').toString('utf8') : '';
        if (!timingSafeEqual(hash(supplied), expected)) {
          res.writeHead(401, {
            'WWW-Authenticate': 'Basic realm="Linden Court Management", charset="UTF-8"',
            'Cache-Control': 'no-store',
          });
          return res.end('Sign in to the Linden Court Management.');
        }
      }
      if (apiRequest) return await api(req, res, () => {});
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' });
        return res.end();
      }
      const filename = path === '/' ? 'index.html' : /^\/assets\/[A-Za-z0-9_.-]+$/.test(path) ? path.slice(1) : null;
      if (!filename) {
        res.writeHead(404);
        return res.end('Not found');
      }
      const content = await readFile(new URL(filename, dist));
      res.writeHead(200, {
        'Content-Type': types[extname(filename)] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-cache',
      });
      return res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      const missing = error.code === 'ENOENT';
      if (!missing) console.error(error);
      res.writeHead(missing ? 404 : 500);
      return res.end(missing ? 'Not found' : 'Server error');
    }
  };
}

export async function startProduction() {
  const password = process.env.LINDEN_DEMO_PASSWORD;
  const port = Number(process.env.PORT || 4173);
  const host = process.env.RENDER ? '0.0.0.0' : '127.0.0.1';
  if (process.env.RENDER && (!password || password.length < 12)) {
    throw new Error('Set LINDEN_DEMO_PASSWORD to a password of at least 12 characters in Render.');
  }
  await readFile(new URL('index.html', dist));
  const db = openDatabase();
  const server = createServer(createProductionHandler(db, password));
  server.once('close', () => db.close());
  server.listen(port, host, () => console.log('Linden Court listening on ' + host + ':' + port));
  return server;
}
