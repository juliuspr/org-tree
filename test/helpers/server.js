// Starts the real server on a free port against a temporary data folder.
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../../server/app.js';

/**
 * Write a data folder from a description:
 * { scenarios: [{ id, name, description, files: { nodes, relationships, signals } }] }
 * following docs/data-format.md.
 */
export async function writeDataFolder(dir, { scenarios }) {
  const index = scenarios.map(({ id, name, description }) => ({ id, name, description }));
  await writeFile(join(dir, 'scenarios.json'), JSON.stringify({ scenarios: index }, null, 2));
  for (const { id, files = {} } of scenarios) {
    const folder = join(dir, 'scenarios', id);
    await mkdir(folder, { recursive: true });
    for (const [name, content] of Object.entries(files)) {
      await writeFile(join(folder, `${name}.json`), JSON.stringify(content, null, 2));
    }
  }
}

export async function startTestServer(data) {
  const dataDir = await mkdtemp(join(tmpdir(), 'org-tree-test-'));
  await writeDataFolder(dataDir, data);
  const server = createServer({ dataDir });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}`;

  return {
    url,
    dataDir,
    get: (path, options) => fetch(url + path, options),
    /** Send a request with an optional JSON body. */
    send: (method, path, body) =>
      fetch(url + path, {
        method,
        headers: body === undefined ? {} : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    async close() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
      await rm(dataDir, { recursive: true, force: true });
    },
  };
}
