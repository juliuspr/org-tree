// The HTTP server (ADR-0001): serves the static app and the JSON API.
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { apiRoutes } from './api.js';
import { serveStatic } from './static.js';
import { createStore } from './store.js';
import { createEvents } from './events.js';

const APP_DIR = fileURLToPath(new URL('../app', import.meta.url));

/**
 * Create the server (not yet listening).
 * @param {{ dataDir: string, appDir?: string }} options
 */
export function createServer({ dataDir, appDir = APP_DIR }) {
  const store = createStore(resolve(dataDir));
  const routes = apiRoutes(store).map((route) => ({ ...route, match: compile(route.path) }));
  const root = resolve(appDir);
  const events = createEvents(resolve(dataDir));

  const server = http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');

      // The live-update event stream (events.js) holds its response open.
      if (pathname === '/api/events' && req.method === 'GET') return events.subscribe(req, res);

      if (pathname.startsWith('/api/')) {
        for (const route of routes) {
          const params = route.match(pathname);
          if (params && route.method === req.method) {
            const { status, body } = await route.handler({ params, req });
            return sendJson(res, status, body);
          }
        }
        return sendJson(res, 404, { error: `No API route ${req.method} ${pathname}` });
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        const file = await serveStatic(root, pathname);
        if (file) {
          res.writeHead(200, { 'content-type': file.type, 'cache-control': 'no-cache' });
          return res.end(req.method === 'HEAD' ? undefined : file.body);
        }
      }
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    } catch (error) {
      sendJson(res, error.status ?? 500, { error: error.message });
    }
  });
  server.on('close', () => events.close());
  return server;
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

/** Turn '/api/scenarios/:id' into a matcher returning params or null. */
function compile(pattern) {
  const parts = pattern.split('/');
  return (pathname) => {
    const actual = pathname.split('/');
    if (actual.length !== parts.length) return null;
    const params = {};
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].startsWith(':')) params[parts[i].slice(1)] = decodeURIComponent(actual[i]);
      else if (parts[i] !== actual[i]) return null;
    }
    return params;
  };
}
