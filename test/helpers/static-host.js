// A generic static file server, standing in for a static host with no
// Org Tree API: it serves a folder's files and 404s everything else.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, sep } from 'node:path';

export async function startStaticHost(root) {
  const server = http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const file = join(root, normalize(decodeURIComponent(pathname)));
    try {
      if (!file.startsWith(root + sep)) throw new Error('outside root');
      const [body, info] = await Promise.all([readFile(file), stat(file)]);
      res.writeHead(200, {
        'content-type': file.endsWith('.json') ? 'application/json' : 'application/octet-stream',
        'last-modified': info.mtime.toUTCString(),
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/html' });
      res.end('<h1>404 Not Found</h1>');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  return {
    url,
    async close() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
