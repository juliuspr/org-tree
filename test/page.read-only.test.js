// Read-only mode (#11): without the server, the page reads the data files
// straight from a static host. These tests drive the page's data source
// (app/data-source.js, no DOM) against a generic static file server and
// check it reads what the server API would.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { utimes } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { startTestServer } from './helpers/server.js';
import { startStaticHost } from './helpers/static-host.js';
import { apiAvailable, createStaticSource } from '../app/data-source.js';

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

let api;
let host;
let source;
before(async () => {
  // One data folder, served both by our server and by a generic static host
  // (as when the whole repo is put on a static host).
  api = await startTestServer({
    scenarios: [
      {
        id: 'now',
        name: 'Nåsituasjon',
        description: 'How it is today',
        files: { nodes: nodesFile, relationships: relationshipsFile, signals: { signals: [] } },
      },
      { id: 'proposal-a', name: 'Forslag A', files: { nodes: { nodes: [] } } },
    ],
  });
  host = await startStaticHost(dirname(api.dataDir));
  source = createStaticSource(`${host.url}/${basename(api.dataDir)}/`);
});
after(async () => {
  await host.close();
  await api.close();
});

test('the API counts as available when our server answers', async () => {
  assert.equal(await apiAvailable(`${api.url}/`), true);
});

test('the API counts as unavailable on a static host, which has no API', async () => {
  assert.equal(await apiAvailable(`${host.url}/`), false);
});

test('the API counts as unavailable when nothing answers at all', async () => {
  const gone = await startStaticHost(dirname(api.dataDir));
  const url = `${gone.url}/`;
  await gone.close();
  assert.equal(await apiAvailable(url), false);
});

const summary =({ id, name, description }) => ({ id, name, description });

test('lists Scenarios from the static data files, as the API does', async () => {
  const fromFiles = await source.listScenarios();
  assert.deepEqual(fromFiles.map(summary), [
    { id: 'now', name: 'Nåsituasjon', description: 'How it is today' },
    { id: 'proposal-a', name: 'Forslag A', description: '' },
  ]);
  const fromApi = (await (await api.get('/api/scenarios')).json()).scenarios;
  assert.deepEqual(fromFiles.map(summary), fromApi.map(summary));
});

test('a listed Scenario last changed when its newest file did, as the static host reports it', async () => {
  const older = new Date('2026-03-01T00:00:00.000Z');
  const newest = new Date('2026-03-04T05:06:07.000Z');
  for (const [file, time] of [['nodes', older], ['relationships', newest], ['signals', older]]) {
    await utimes(join(api.dataDir, 'scenarios', 'now', `${file}.json`), time, time);
  }
  const [now] = await source.listScenarios();
  assert.equal(now.lastChanged, '2026-03-04T05:06:07.000Z');
});

test('reads a whole Scenario from the static data files, as the API does, without version tokens', async () => {
  const fromFiles = await source.readScenario('now');
  const fromApi = await (await api.get('/api/scenarios/now')).json();
  assert.equal(fromFiles.id, 'now');
  assert.equal(fromFiles.name, 'Nåsituasjon');
  assert.equal(fromFiles.description, 'How it is today');
  assert.deepEqual(fromFiles.files.nodes, { version: null, content: nodesFile });
  assert.deepEqual(fromFiles.files.relationships, { version: null, content: relationshipsFile });
  for (const file of ['nodes', 'relationships', 'signals']) {
    assert.deepEqual(fromFiles.files[file].content, fromApi.files[file].content);
  }
});

test('a missing Scenario file reads as null content, as the API does', async () => {
  const scenario = await source.readScenario('proposal-a');
  assert.deepEqual(scenario.files.nodes.content, { nodes: [] });
  assert.deepEqual(scenario.files.signals, { version: null, content: null });
});

test('reading an unknown Scenario fails with a readable error', async () => {
  await assert.rejects(source.readScenario('nope'), /nope/);
});
