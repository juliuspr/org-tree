import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  roleTypes: ['Studieleder'],
  nodes: [
    { id: 'n-lead', kind: 'role', name: 'Studieleder', roleType: 'Studieleder' },
    { id: 'n-prog', kind: 'programme', name: 'Orgel', programmeType: 'BA' },
  ],
};

let server;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [{ id: 'now', name: 'Nå', files: { nodes: nodesFile, relationships: { relationships: [] }, signals: { signals: [] } } }],
  });
});
afterEach(() => server.close());

const version = async () => (await (await server.get('/api/scenarios/now')).json()).files.nodes.version;
const put = async (nodes) =>
  server.send('PUT', '/api/scenarios/now/files/nodes', { version: await version(), content: { ...nodesFile, nodes } });

test('Students and Undervisere are saved when whole numbers of 0 or more', async () => {
  const nodes = [
    { ...nodesFile.nodes[0], teachers: 12 },
    { ...nodesFile.nodes[1], students: 0 },
  ];
  const res = await put(nodes);
  assert.equal(res.status, 200);
  const saved = JSON.parse(await readFile(join(server.dataDir, 'scenarios', 'now', 'nodes.json'), 'utf8'));
  assert.deepEqual(saved.nodes, nodes);
});

test('Students or Undervisere that is not a whole number of 0 or more is refused', async () => {
  for (const [index, field, value] of [[1, 'students', -4], [1, 'students', 1.5], [0, 'teachers', -1], [0, 'teachers', '3']]) {
    const nodes = nodesFile.nodes.map((n, i) => (i === index ? { ...n, [field]: value } : n));
    const res = await put(nodes);
    assert.equal(res.status, 422, `${field} ${value}`);
    const body = await res.json();
    assert.deepEqual(body.errors.map((e) => e.code), ['invalid-number']);
    assert.deepEqual(body.errors[0].params, { id: nodes[index].id, field, value });
  }
});
