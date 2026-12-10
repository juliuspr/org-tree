// Courses, Course parts and Part of through the server and the Scenario
// session (#40): saved and read back unchanged, refused when invalid, and
// removing a Course part in the page can be undone.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { removeNode, scenarioFromFiles, validateScenario } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodes = [
  { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
  { id: 'n-utho14', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO14', position: { x: 40, y: 500 } },
  { id: 'n-forum', kind: 'course_part', name: 'Forum og interpretasjon', description: 'Shared by many Courses' },
];
const relationships = [
  { id: 'r-1', type: 'part_of', from: 'n-forum', to: 'n-utho11' },
  { id: 'r-2', type: 'part_of', from: 'n-forum', to: 'n-utho14', note: 'Second year' },
];

let server;
const realFetch = globalThis.fetch;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [{ id: 'now', name: 'Nå', files: { nodes: { bodyTypes: [], nodes: [] }, relationships: { relationships: [] }, signals: { signals: [] } } }],
  });
  globalThis.fetch = (path, options) => realFetch(path.startsWith('/') ? server.url + path : path, options);
});
afterEach(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

const read = async () => (await server.get('/api/scenarios/now')).json();
const onDisk = async (file) => JSON.parse(await readFile(join(server.dataDir, 'scenarios', 'now', `${file}.json`), 'utf8'));
const write = async (file, content) =>
  server.send('PUT', `/api/scenarios/now/files/${file}`, { version: (await read()).files[file].version, content });

test('a Scenario with Courses, Course parts and Part of is saved and reads back unchanged and valid', async () => {
  assert.equal((await write('nodes', { bodyTypes: [], nodes })).status, 200);
  assert.equal((await write('relationships', { relationships })).status, 200);

  const files = Object.fromEntries(Object.entries((await read()).files).map(([name, f]) => [name, f.content]));
  const scenario = scenarioFromFiles(files);
  assert.deepEqual(scenario.nodes, nodes);
  assert.deepEqual(scenario.relationships, relationships);
  assert.deepEqual(validateScenario(scenario), []);
});

test('a write with a Part of from a Course to a Course part is refused', async () => {
  await write('nodes', { bodyTypes: [], nodes });
  const res = await write('relationships', { relationships: [{ id: 'r-1', type: 'part_of', from: 'n-utho11', to: 'n-forum' }] });
  assert.equal(res.status, 422);
  assert.deepEqual(await onDisk('relationships'), { relationships: [] });
});

test('removing a Course part in the page takes its Part of with it, and undo brings both back', async () => {
  await write('nodes', { bodyTypes: [], nodes });
  await write('relationships', { relationships });
  const session = createScenarioSession('now', { onChange() {}, onError() {} });
  await session.load();

  await session.commit(removeNode(session.scenario, 'n-forum'));
  assert.deepEqual((await onDisk('nodes')).nodes.map((n) => n.id), ['n-utho11', 'n-utho14']);
  assert.deepEqual((await onDisk('relationships')).relationships, []);

  await session.undo();
  assert.deepEqual((await onDisk('nodes')).nodes, nodes);
  assert.deepEqual((await onDisk('relationships')).relationships, relationships);
});
