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
const put = (path, body) => server.send('PUT', path, body);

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

test('a write based on a stale version is refused as a conflict, with the current file', async () => {
  const before = await read();
  // Someone (Claude) edits the file on disk after the page read it.
  const edited = { ...nodesFile, nodes: [...nodesFile.nodes, { id: 'n-x', kind: 'unit', name: 'X' }] };
  await writeFile(join(server.dataDir, 'scenarios', 'now', 'nodes.json'), JSON.stringify(edited));

  const res = await put('/api/scenarios/now/files/nodes', {
    version: before.nodes.version,
    content: { ...nodesFile, nodes: [] },
  });
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.code, 'conflict');
  assert.match(body.error, /changed/);
  assert.deepEqual(body.current.content, edited);
  assert.equal(body.current.version, (await read()).nodes.version);
  assert.deepEqual(await onDisk('nodes'), edited, 'the file is left as it was');
});

test('creating a missing file needs version null; a file that exists cannot be written as new', async () => {
  const ok = await put('/api/scenarios/empty/files/nodes', { version: null, content: { bodyTypes: [], nodes: [] } });
  assert.equal(ok.status, 200);
  assert.deepEqual(await onDisk('nodes', 'empty'), { bodyTypes: [], nodes: [] });

  const again = await put('/api/scenarios/empty/files/nodes', { version: null, content: { nodes: [] } });
  assert.equal(again.status, 409);
});

test('a write that would make the Scenario invalid is refused with readable errors', async () => {
  const before = await read();
  // Removing the Board leaves the Rector's Line pointing at nothing, and a
  // new Body uses a Body type that is not in the list.
  const content = {
    bodyTypes: ['Styre'],
    nodes: [
      { id: 'n-rector', kind: 'role', name: 'Rektor' },
      { id: 'n-council', kind: 'body', name: 'Rådet', bodyType: 'Råd' },
    ],
  };
  const res = await put('/api/scenarios/now/files/nodes', { version: before.nodes.version, content });
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.code, 'invalid');
  assert.match(body.error, /not saved/);
  assert.deepEqual(body.errors.map((e) => e.code).sort(), ['missing-node', 'unknown-body-type']);
  assert.ok(body.errors.some((e) => /"n-board"/.test(e.message)));
  assert.ok(body.errors.some((e) => /"Råd"/.test(e.message)));

  assert.deepEqual(await onDisk('nodes'), nodesFile, 'nothing was written');
  assert.equal((await read()).nodes.version, before.nodes.version);
});

test('file content of the wrong shape is refused as invalid', async () => {
  const before = await read();
  for (const content of [undefined, [], 'nodes', { nodes: 'n-rector' }, { bodyTypes: 'Styre', nodes: [] }]) {
    const res = await put('/api/scenarios/now/files/nodes', { version: before.nodes.version, content });
    assert.equal(res.status, 422, JSON.stringify(content));
    const body = await res.json();
    assert.equal(body.errors[0].code, 'invalid-file');
    assert.match(body.errors[0].message, /nodes/);
  }
  assert.deepEqual(await onDisk('nodes'), nodesFile);
});

test('a write is refused readably while another file of the Scenario is not valid JSON', async () => {
  const before = await read();
  await writeFile(join(server.dataDir, 'scenarios', 'now', 'relationships.json'), '{ "relationships": [');
  const res = await put('/api/scenarios/now/files/nodes', { version: before.nodes.version, content: nodesFile });
  assert.equal(res.status, 422);
  const [error] = (await res.json()).errors;
  assert.equal(error.code, 'unreadable-file');
  assert.match(error.message, /relationships/);
});

test('writing an unknown Scenario or file is a 404; a body that is not JSON a 400', async () => {
  assert.equal((await put('/api/scenarios/nope/files/nodes', { version: null, content: {} })).status, 404);
  assert.equal((await put('/api/scenarios/now/files/secrets', { version: null, content: {} })).status, 404);
  const res = await fetch(`${server.url}/api/scenarios/now/files/nodes`, { method: 'PUT', body: '{nope' });
  assert.equal(res.status, 400);
});
