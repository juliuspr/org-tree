import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { utimes, writeFile } from 'node:fs/promises';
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
const signalsFile = { signals: [] };

let server;
before(async () => {
  server = await startTestServer({
    scenarios: [
      {
        id: 'now',
        name: 'Nåsituasjon',
        description: 'How it is today',
        files: { nodes: nodesFile, relationships: relationshipsFile, signals: signalsFile },
      },
      { id: 'proposal-a', name: 'Forslag A', description: '', files: { nodes: { nodes: [] } } },
    ],
  });
});
after(() => server.close());

test('lists Scenarios with name, description and when they last changed', async () => {
  const known = new Date('2026-03-04T05:06:07.000Z');
  for (const file of ['nodes', 'relationships', 'signals']) {
    await utimes(join(server.dataDir, 'scenarios', 'now', `${file}.json`), known, known);
  }

  const res = await server.get('/api/scenarios');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  const body = await res.json();
  assert.deepEqual(
    body.scenarios.map(({ id, name, description }) => ({ id, name, description })),
    [
      { id: 'now', name: 'Nåsituasjon', description: 'How it is today' },
      { id: 'proposal-a', name: 'Forslag A', description: '' },
    ],
  );
  assert.equal(body.scenarios[0].lastChanged, '2026-03-04T05:06:07.000Z');
});

test('reads a whole Scenario: its files with content and a version token each', async () => {
  const res = await server.get('/api/scenarios/now');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.id, 'now');
  assert.equal(body.name, 'Nåsituasjon');
  assert.equal(body.description, 'How it is today');
  assert.deepEqual(body.files.nodes.content, nodesFile);
  assert.deepEqual(body.files.relationships.content, relationshipsFile);
  assert.deepEqual(body.files.signals.content, signalsFile);
  for (const file of ['nodes', 'relationships', 'signals']) {
    assert.equal(typeof body.files[file].version, 'string');
    assert.ok(body.files[file].version.length > 0);
  }
});

test('a missing Scenario file reads as null content with no version', async () => {
  const body = await (await server.get('/api/scenarios/proposal-a')).json();
  assert.deepEqual(body.files.nodes.content, { nodes: [] });
  assert.deepEqual(body.files.signals, { version: null, content: null });
});

test('reading an unknown Scenario is a 404 with a readable error', async () => {
  const res = await server.get('/api/scenarios/nope');
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /nope/);
});

test('version tokens follow file content, including edits made on disk', async () => {
  const read = async () => (await (await server.get('/api/scenarios/now')).json()).files;
  const first = await read();
  assert.deepEqual(await read(), first, 'unchanged files keep their tokens');

  const edited = { ...nodesFile, nodes: [...nodesFile.nodes, { id: 'n-x', kind: 'unit', name: 'X' }] };
  await writeFile(join(server.dataDir, 'scenarios', 'now', 'nodes.json'), JSON.stringify(edited));

  const second = await read();
  assert.notEqual(second.nodes.version, first.nodes.version);
  assert.deepEqual(second.nodes.content, edited);
  assert.equal(second.relationships.version, first.relationships.version);
});
