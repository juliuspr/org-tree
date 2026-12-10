// Pinned positions (#9) through the server: a pin is saved with the Nodes
// file and read back after a reload; an unpin removes it; a malformed
// position is refused.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { pinNode, unpinNode } from '../app/model/index.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: [],
  nodes: [
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
  ],
};

let server;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [{ id: 'now', name: 'Nåsituasjon', files: { nodes: nodesFile, relationships: { relationships: [] } } }],
  });
});
afterEach(() => server.close());

const readNodes = async () => (await (await server.get('/api/scenarios/now')).json()).files.nodes;
const putNodes = (version, content) => server.send('PUT', '/api/scenarios/now/files/nodes', { version, content });

test('a pinned position is saved and still there after a reload; unpinning removes it', async () => {
  const before = await readNodes();
  const pinned = await putNodes(before.version, pinNode(before.content, 'n-unit', { x: 310.6, y: -42.2 }));
  assert.equal(pinned.status, 200);

  const reloaded = await readNodes();
  assert.deepEqual(reloaded.content.nodes.find((n) => n.id === 'n-unit').position, { x: 311, y: -42 });

  const unpinned = await putNodes(reloaded.version, unpinNode(reloaded.content, 'n-unit'));
  assert.equal(unpinned.status, 200);
  assert.deepEqual((await readNodes()).content, nodesFile);
});

test('a malformed position is refused with a readable error', async () => {
  const before = await readNodes();
  const content = { ...nodesFile, nodes: [{ ...nodesFile.nodes[0], position: { x: 'left' } }, nodesFile.nodes[1]] };
  const res = await putNodes(before.version, content);
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.deepEqual(body.errors.map((e) => e.code), ['invalid-position']);
  assert.match(body.errors[0].message, /"n-rector"/);
});
