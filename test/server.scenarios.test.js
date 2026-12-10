import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startTestServer } from './helpers/server.js';
import { DEFAULT_BODY_TYPES, DEFAULT_ROLE_TYPES, scenarioFromFiles, validateScenario } from '../app/model/index.js';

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
  assert.deepEqual(scenario.bodyTypes, [...DEFAULT_BODY_TYPES]);
  assert.deepEqual(scenario.roleTypes, [...DEFAULT_ROLE_TYPES]);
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

test('duplicates a Scenario into an independent copy with identical Node ids', async () => {
  const res = await server.send('POST', '/api/scenarios/nasituasjon/duplicate', {
    name: 'Forslag B',
    description: 'Starting from today',
  });
  assert.equal(res.status, 201);
  const copy = await res.json();
  assert.equal(copy.id, 'forslag-b');
  assert.equal(copy.name, 'Forslag B');
  assert.equal(copy.description, 'Starting from today');
  assert.deepEqual((await list()).map((s) => s.id), ['nasituasjon', 'forslag-b']);

  const duplicated = scenarioFromFiles(contents(await read('forslag-b')));
  assert.deepEqual(duplicated.nodes.map((n) => n.id), ['n-rector', 'n-board']);
  assert.deepEqual(duplicated, scenarioFromFiles(contents(await read('nasituasjon'))));

  // Changing the copy's files leaves the original alone.
  await writeFile(
    join(server.dataDir, 'scenarios', 'forslag-b', 'nodes.json'),
    JSON.stringify({ bodyTypes: [], nodes: [] }),
  );
  assert.deepEqual(contents(await read('nasituasjon')).nodes, nodesFile);
});

test('a duplicate without a name is named after the original', async () => {
  const res = await server.send('POST', '/api/scenarios/nasituasjon/duplicate', {});
  assert.equal(res.status, 201);
  const copy = await res.json();
  assert.equal(copy.name, 'Nåsituasjon (copy)');
  assert.equal(copy.description, 'How it is today');
  assert.equal(copy.id, 'nasituasjon-copy');
});

test('renaming a Scenario and editing its description persist; its id stays', async () => {
  const res = await server.send('PATCH', '/api/scenarios/nasituasjon', {
    name: 'Today',
    description: 'As it really is',
  });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    id: 'nasituasjon',
    name: 'Today',
    description: 'As it really is',
  });
  const [listed] = await list();
  assert.deepEqual(
    { id: listed.id, name: listed.name, description: listed.description },
    { id: 'nasituasjon', name: 'Today', description: 'As it really is' },
  );
  const opened = await read('nasituasjon');
  assert.equal(opened.name, 'Today');
  assert.deepEqual(contents(opened).nodes, nodesFile);
});

test('editing only the description keeps the name', async () => {
  const res = await server.send('PATCH', '/api/scenarios/nasituasjon', { description: '' });
  assert.equal(res.status, 200);
  const [listed] = await list();
  assert.equal(listed.name, 'Nåsituasjon');
  assert.equal(listed.description, '');
});

test('renaming to an empty name is rejected; renaming an unknown Scenario is a 404', async () => {
  const empty = await server.send('PATCH', '/api/scenarios/nasituasjon', { name: '' });
  assert.equal(empty.status, 400);
  assert.match((await empty.json()).error, /name/i);
  assert.equal((await list())[0].name, 'Nåsituasjon');

  const unknown = await server.send('PATCH', '/api/scenarios/nope', { name: 'X' });
  assert.equal(unknown.status, 404);
});

test("deleting a Scenario removes it from the list and removes its data", async () => {
  await server.send('POST', '/api/scenarios', { name: 'Forslag A' });
  const res = await server.send('DELETE', '/api/scenarios/nasituasjon');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { id: 'nasituasjon' });

  assert.deepEqual((await list()).map((s) => s.id), ['forslag-a']);
  assert.equal((await server.get('/api/scenarios/nasituasjon')).status, 404);
  await assert.rejects(stat(join(server.dataDir, 'scenarios', 'nasituasjon')), { code: 'ENOENT' });
  assert.equal((await server.get('/api/scenarios/forslag-a')).status, 200);
});

test('deleting an unknown Scenario is a 404 and deletes nothing', async () => {
  const res = await server.send('DELETE', '/api/scenarios/..');
  assert.equal(res.status, 404);
  assert.equal((await server.send('DELETE', '/api/scenarios/nope')).status, 404);
  assert.equal((await list()).length, 1);
  assert.equal((await server.get('/api/scenarios/nasituasjon')).status, 200);
});

test('duplicating an unknown Scenario is a 404', async () => {
  const res = await server.send('POST', '/api/scenarios/nope/duplicate', { name: 'X' });
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /nope/);
  assert.equal((await list()).length, 1);
});
