// Programme types through the server and the Scenario session: the list is
// accepted in writes, carried by new and duplicated Scenarios, validated on
// write, and adding one in the page is saved and can be undone.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { addNodeType, scenarioFromFiles, updateNode } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: [],
  programmeTypes: ['BA', 'MA'],
  nodes: [{ id: 'n-p', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA' }],
};
const old = { bodyTypes: [], nodes: [{ id: 'n-p', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA' }] };

let server;
const realFetch = globalThis.fetch;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [
      { id: 'now', name: 'Nå', files: { nodes: nodesFile, relationships: { relationships: [] }, signals: { signals: [] } } },
      { id: 'old', name: 'Gammel', files: { nodes: old, relationships: { relationships: [] }, signals: { signals: [] } } },
    ],
  });
  globalThis.fetch = (path, options) => realFetch(path.startsWith('/') ? server.url + path : path, options);
});
afterEach(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

const read = async (id) => (await server.get(`/api/scenarios/${id}`)).json();
const onDisk = async (file, id = 'now') =>
  JSON.parse(await readFile(join(server.dataDir, 'scenarios', id, `${file}.json`), 'utf8'));
const contents = (scenario) => Object.fromEntries(Object.entries(scenario.files).map(([n, f]) => [n, f.content]));

test('a write with programmeTypes is accepted and a list of the wrong shape is refused', async () => {
  const { files } = await read('now');
  const content = { ...nodesFile, programmeTypes: ['BA', 'MA', 'PhD'] };
  const ok = await server.send('PUT', '/api/scenarios/now/files/nodes', { version: files.nodes.version, content });
  assert.equal(ok.status, 200);
  assert.deepEqual((await onDisk('nodes')).programmeTypes, ['BA', 'MA', 'PhD']);

  const bad = await server.send('PUT', '/api/scenarios/now/files/nodes', {
    version: (await read('now')).files.nodes.version,
    content: { ...nodesFile, programmeTypes: 'BA' },
  });
  assert.equal(bad.status, 422);
  assert.equal((await bad.json()).errors[0].code, 'invalid-file');
});

test('a write using a Programme type that is not in the list is refused', async () => {
  const { files } = await read('now');
  const content = { ...nodesFile, nodes: [{ id: 'n-p', kind: 'programme', name: 'K', programmeType: 'PhD' }] };
  const res = await server.send('PUT', '/api/scenarios/now/files/nodes', { version: files.nodes.version, content });
  assert.equal(res.status, 422);
  assert.deepEqual((await res.json()).errors.map((e) => e.code), ['unknown-programme-type']);
});

test('a nodes file without programmeTypes reads with the defaults and is valid', async () => {
  const scenario = scenarioFromFiles(contents(await read('old')));
  assert.deepEqual(scenario.programmeTypes, ['BA', 'MA', 'VU', 'Other']);
  const res = await server.send('PUT', '/api/scenarios/old/files/nodes', {
    version: (await read('old')).files.nodes.version,
    content: old,
  });
  assert.equal(res.status, 200, 'a file without the list is still accepted');
});

test('a new Scenario and a duplicate carry the Programme types', async () => {
  const created = await (await server.send('POST', '/api/scenarios', { name: 'Ny' })).json();
  assert.deepEqual((await onDisk('nodes', created.id)).programmeTypes, ['BA', 'MA', 'VU', 'Other']);

  const copy = await (await server.send('POST', '/api/scenarios/now/duplicate', { name: 'Kopi' })).json();
  assert.deepEqual((await onDisk('nodes', copy.id)).programmeTypes, ['BA', 'MA']);

  const copyOfOld = await (await server.send('POST', '/api/scenarios/old/duplicate', { name: 'Kopi 2' })).json();
  assert.deepEqual((await onDisk('nodes', copyOfOld.id)).programmeTypes, ['BA', 'MA', 'VU', 'Other']);
});

test('adding a Programme type in the page saves it with the Node, and undo takes both back', async () => {
  const session = createScenarioSession('now', { onChange() {}, onError() {} });
  await session.load();

  // What the editor does: add the type to the list and give it to the Node in one step.
  await session.commit(
    updateNode(addNodeType(session.scenario, 'programme', ' PhD '), 'n-p', { programmeType: 'PhD' }),
  );
  let nodes = await onDisk('nodes');
  assert.deepEqual(nodes.programmeTypes, ['BA', 'MA', 'PhD']);
  assert.equal(nodes.nodes[0].programmeType, 'PhD');

  await session.undo();
  nodes = await onDisk('nodes');
  assert.deepEqual(nodes.programmeTypes, ['BA', 'MA']);
  assert.equal(nodes.nodes[0].programmeType, 'BA');

  await session.redo();
  assert.deepEqual((await onDisk('nodes')).programmeTypes, ['BA', 'MA', 'PhD']);
});
