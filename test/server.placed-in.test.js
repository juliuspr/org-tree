// Placed in through the server (#42): saved and read back unchanged, and a
// write with a wrong Placed in is refused.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scenarioFromFiles, validateScenario } from '../app/model/index.js';
import { startTestServer } from './helpers/server.js';

const nodes = [
  { id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' },
  { id: 'n-bamp', kind: 'programme', name: 'BAMP', programmeType: 'BA' },
  { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
];
const relationships = [
  { id: 'r-1', type: 'placed_in', from: 'n-utho11', to: 'n-bukl' },
  { id: 'r-2', type: 'placed_in', from: 'n-utho11', to: 'n-bamp', note: 'Second year' },
];

let server;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [{ id: 'now', name: 'Nå', files: { nodes: { bodyTypes: [], nodes: [] }, relationships: { relationships: [] }, signals: { signals: [] } } }],
  });
});
afterEach(async () => {
  await server.close();
});

const read = async () => (await server.get('/api/scenarios/now')).json();
const onDisk = async (file) => JSON.parse(await readFile(join(server.dataDir, 'scenarios', 'now', `${file}.json`), 'utf8'));
const write = async (file, content) =>
  server.send('PUT', `/api/scenarios/now/files/${file}`, { version: (await read()).files[file].version, content });

test('a Scenario with Placed in is saved and reads back unchanged and valid', async () => {
  assert.equal((await write('nodes', { bodyTypes: [], nodes })).status, 200);
  assert.equal((await write('relationships', { relationships })).status, 200);

  const files = Object.fromEntries(Object.entries((await read()).files).map(([name, f]) => [name, f.content]));
  const scenario = scenarioFromFiles(files);
  assert.deepEqual(scenario.relationships, relationships);
  assert.deepEqual(validateScenario(scenario), []);
});

test('a write with a Placed in from a Programme to a Course, or a repeated one, is refused', async () => {
  await write('nodes', { bodyTypes: [], nodes });
  const wrong = await write('relationships', { relationships: [{ id: 'r-1', type: 'placed_in', from: 'n-bukl', to: 'n-utho11' }] });
  assert.equal(wrong.status, 422);
  const twice = await write('relationships', {
    relationships: [relationships[0], { ...relationships[0], id: 'r-9' }],
  });
  assert.equal(twice.status, 422);
  assert.deepEqual(await onDisk('relationships'), { relationships: [] });
});
