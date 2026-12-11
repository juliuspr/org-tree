// Variants through the server (#43): a Scenario with Variants, a Course Placed
// in one and a Responsible for to one is saved and read back unchanged and
// valid; a Variant without a Programme is refused.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scenarioFromFiles, validateScenario } from '../app/model/index.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: [],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' },
    { id: 'n-slagverk', kind: 'variant', name: 'Slagverk', programme: 'n-bukl', description: 'Slagverk students' },
    { id: 'n-klaver', kind: 'variant', name: 'Klaver', programme: 'n-bukl', position: { x: 40, y: 400 } },
    { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
    { id: 'n-forum', kind: 'course_part', name: 'Forum og interpretasjon' },
    { id: 'n-leder', kind: 'role', name: 'Seksjonsleder' },
  ],
};
const relationships = [
  { id: 'r-1', type: 'placed_in', from: 'n-utho11', to: 'n-slagverk' },
  { id: 'r-2', type: 'placed_in', from: 'n-utho11', to: 'n-bukl' },
  { id: 'r-3', type: 'part_of', from: 'n-forum', to: 'n-utho11' },
  { id: 'r-4', type: 'responsible_for', from: 'n-leder', to: 'n-klaver', note: 'When known' },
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

test('a Scenario with Variants is saved and reads back unchanged and valid', async () => {
  assert.equal((await write('nodes', nodesFile)).status, 200);
  assert.equal((await write('relationships', { relationships })).status, 200);

  const files = Object.fromEntries(Object.entries((await read()).files).map(([name, f]) => [name, f.content]));
  const scenario = scenarioFromFiles(files);
  assert.deepEqual(scenario.nodes, nodesFile.nodes);
  assert.deepEqual(scenario.relationships, relationships);
  assert.deepEqual(validateScenario(scenario), []);
});

test('a write with a Variant without a Programme is refused', async () => {
  const orphan = { ...nodesFile, nodes: [...nodesFile.nodes, { id: 'n-x', kind: 'variant', name: 'Blokkfløyte' }] };
  assert.equal((await write('nodes', orphan)).status, 422);
  assert.deepEqual(await onDisk('nodes'), { bodyTypes: [], nodes: [] });
});
