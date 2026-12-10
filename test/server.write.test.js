import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: ['Styre'],
  nodes: [
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Styre' },
  ],
};
const relationshipsFile = {
  relationships: [{ id: 'r-1', type: 'line', from: 'n-rector', to: 'n-board' }],
};

let server;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [
      {
        id: 'now',
        name: 'Nåsituasjon',
        files: { nodes: nodesFile, relationships: relationshipsFile, signals: { signals: [] } },
      },
      { id: 'empty', name: 'Tom', files: {} },
    ],
  });
});
afterEach(() => server.close());

const read = async (id = 'now') => (await (await server.get(`/api/scenarios/${id}`)).json()).files;
const onDisk = async (file, id = 'now') =>
  JSON.parse(await readFile(join(server.dataDir, 'scenarios', id, `${file}.json`), 'utf8'));
const put = (path, body) =>
  fetch(server.url + path, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

test('a write based on the current version is saved and returns the new version', async () => {
  const before = await read();
  const content = {
    ...nodesFile,
    nodes: [...nodesFile.nodes, { id: 'n-unit', kind: 'unit', name: 'Avdeling' }],
  };

  const res = await put('/api/scenarios/now/files/nodes', { version: before.nodes.version, content });
  assert.equal(res.status, 200);
  const body = await res.json();

  assert.deepEqual(await onDisk('nodes'), content);
  const after = await read();
  assert.deepEqual(after.nodes.content, content);
  assert.equal(body.version, after.nodes.version);
  assert.notEqual(body.version, before.nodes.version);
  assert.equal(after.relationships.version, before.relationships.version);
});
