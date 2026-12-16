// areas.json through the server: read with a version token, written with the
// Area rules enforced against the other files, and carried by a duplicate.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  nodes: [
    { id: 'n-a', kind: 'role', name: 'Fagkontakt A' },
    { id: 'n-b', kind: 'role', name: 'Fagkontakt B' },
  ],
};
const areas = [{ id: 'a-fag', label: 'Fagkontakter', description: 'Ikke forpliktende', members: ['n-a', 'n-b'] }];

let server;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [
      { id: 'now', name: 'Nåsituasjon', files: { nodes: nodesFile, relationships: { relationships: [] }, signals: { signals: [] } } },
      { id: 'drawn', name: 'With Areas', files: { nodes: nodesFile, areas: { areas } } },
    ],
  });
});
afterEach(() => server.close());

const read = async (id) => (await server.get(`/api/scenarios/${id}`)).json();
const write = async (content) =>
  server.send('PUT', '/api/scenarios/now/files/areas', { version: (await read('now')).files.areas.version, content });

test('a Scenario without areas.json reads it as missing', async () => {
  assert.deepEqual((await read('now')).files.areas, { version: null, content: null });
});

test("a Scenario's areas.json is read with a version token", async () => {
  const { files } = await read('drawn');
  assert.deepEqual(files.areas.content, { areas });
  assert.equal(typeof files.areas.version, 'string');
});

test('Areas are saved to areas.json', async () => {
  const response = await write({ areas });
  assert.equal(response.status, 200);
  const onDisk = JSON.parse(await readFile(join(server.dataDir, 'scenarios', 'now', 'areas.json'), 'utf8'));
  assert.deepEqual(onDisk, { areas });
});

test('an Area listing a Node that does not exist is refused with a readable error', async () => {
  const response = await write({ areas: [{ ...areas[0], members: ['n-a', 'n-gone'] }] });
  assert.equal(response.status, 422);
  const body = await response.json();
  assert.ok(body.errors.some((e) => e.code === 'unknown-area-member' && /n-gone/.test(e.message)));
});

test('a duplicated Scenario carries its Areas', async () => {
  const response = await server.send('POST', '/api/scenarios/drawn/duplicate', { name: 'Copy' });
  assert.equal(response.status, 201);
  const { id } = await response.json();
  assert.deepEqual((await read(id)).files.areas.content, { areas });
});
