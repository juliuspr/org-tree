import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers/server.js';
import { scenarioFromFiles, validateScenario } from '../app/model/index.js';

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
const signalsFile = { signals: [] };

let server;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [
      {
        id: 'nasituasjon',
        name: 'Nåsituasjon',
        description: 'How it is today',
        files: { nodes: nodesFile, relationships: relationshipsFile, signals: signalsFile },
      },
    ],
  });
});
afterEach(() => server.close());

const list = async () => (await (await server.get('/api/scenarios')).json()).scenarios;
const read = async (id) => (await server.get(`/api/scenarios/${id}`)).json();
const contents = (scenario) =>
  Object.fromEntries(Object.entries(scenario.files).map(([name, f]) => [name, f.content]));

test('creates a new empty Scenario that can be listed and opened', async () => {
  const res = await server.send('POST', '/api/scenarios', {
    name: 'Forslag A',
    description: 'Merge the two utvalg.',
  });
  assert.equal(res.status, 201);
  const created = await res.json();
  assert.equal(created.id, 'forslag-a');
  assert.equal(created.name, 'Forslag A');
  assert.equal(created.description, 'Merge the two utvalg.');

  assert.deepEqual(
    (await list()).map(({ id, name }) => ({ id, name })),
    [
      { id: 'nasituasjon', name: 'Nåsituasjon' },
      { id: 'forslag-a', name: 'Forslag A' },
    ],
  );

  const opened = await read('forslag-a');
  assert.equal(opened.name, 'Forslag A');
  const scenario = scenarioFromFiles(contents(opened));
  assert.deepEqual(scenario.nodes, []);
  assert.deepEqual(scenario.relationships, []);
  assert.deepEqual(scenario.signals, []);
  assert.deepEqual(validateScenario(scenario), []);
  for (const file of Object.values(opened.files)) assert.equal(typeof file.version, 'string');
});

test('creating a Scenario whose name is taken gets its own id', async () => {
  const res = await server.send('POST', '/api/scenarios', { name: 'Nåsituasjon' });
  assert.equal(res.status, 201);
  const created = await res.json();
  assert.equal(created.id, 'nasituasjon-2');
  assert.equal(created.description, '');
  assert.deepEqual(scenarioFromFiles(contents(await read('nasituasjon'))).nodes, nodesFile.nodes);
});

test('creating a Scenario without a name is rejected with a readable error', async () => {
  for (const body of [{}, { name: '   ' }, { name: 42 }]) {
    const res = await server.send('POST', '/api/scenarios', body);
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /name/i);
  }
  assert.equal((await list()).length, 1);
});
