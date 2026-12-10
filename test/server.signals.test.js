// Writing signals.json through the server: the Pathway rules are enforced on
// every write.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: ['Utvalg'],
  nodes: [
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
    { id: 'n-council', kind: 'body', name: 'Utvalget', bodyType: 'Utvalg' },
  ],
};

let server;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [
      {
        id: 'now',
        name: 'Nåsituasjon',
        files: { nodes: nodesFile, relationships: { relationships: [] }, signals: { signals: [] } },
      },
    ],
  });
});
afterEach(() => server.close());

const version = async () => (await (await server.get('/api/scenarios/now')).json()).files.signals.version;
const write = async (signals) =>
  server.send('PUT', '/api/scenarios/now/files/signals', { version: await version(), content: { signals } });

const signal = (hops, outcome = 'lost') => ({
  id: 's-1',
  name: 'Klage',
  frequency: '~200/year',
  pathways: [{ id: 'p-1', name: 'as it is', outcome, hops }],
});

test('a Signal with a Pathway of connected Hops is saved', async () => {
  const signals = [
    signal([
      { from: 'n-students', to: 'n-unit', channel: 'email' },
      { from: 'n-unit', to: 'n-council', channel: 'meeting', note: 'Off-structure' },
    ]),
  ];
  const response = await write(signals);
  assert.equal(response.status, 200);
  const onDisk = JSON.parse(await readFile(join(server.dataDir, 'scenarios', 'now', 'signals.json'), 'utf8'));
  assert.deepEqual(onDisk, { signals });
});

test('a Pathway whose Hops do not connect, or that points at a missing Node, is refused with readable errors', async () => {
  const response = await write([
    signal([
      { from: 'n-students', to: 'n-unit', channel: 'email' },
      { from: 'n-council', to: 'n-gone', channel: 'meeting' },
    ]),
  ]);
  assert.equal(response.status, 422);
  const body = await response.json();
  assert.deepEqual(body.errors.map((e) => e.code).sort(), ['disconnected-hops', 'missing-node']);
  assert.ok(body.errors.every((e) => typeof e.message === 'string' && e.message.length > 0));
});
