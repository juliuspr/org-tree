// Removing a Programme with Variants through the Scenario session against the
// real server (#43): its Variants and their Relationships go with it, and
// undo brings everything back.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { removeNode } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: [],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' },
    { id: 'n-slagverk', kind: 'variant', name: 'Slagverk', programme: 'n-bukl' },
    { id: 'n-klaver', kind: 'variant', name: 'Klaver', programme: 'n-bukl' },
    { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
    { id: 'n-leder', kind: 'role', name: 'Seksjonsleder' },
  ],
};
const relationshipsFile = {
  relationships: [
    { id: 'r-1', type: 'placed_in', from: 'n-utho11', to: 'n-slagverk' },
    { id: 'r-2', type: 'responsible_for', from: 'n-leder', to: 'n-klaver' },
  ],
};

let server;
let session;
const realFetch = globalThis.fetch;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [{ id: 'now', name: 'Nåsituasjon', files: { nodes: nodesFile, relationships: relationshipsFile, signals: { signals: [] } } }],
  });
  globalThis.fetch = (path, options) => realFetch(path.startsWith('/') ? server.url + path : path, options);
  session = createScenarioSession('now', { onChange() {}, onError: () => {} });
  await session.load();
});
afterEach(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

const saved = async () => (await (await server.get('/api/scenarios/now')).json()).files;

test('removing a Programme with Variants is saved, and undo restores the Variants and their Relationships', async () => {
  await session.commit(removeNode(session.scenario, 'n-bukl'));
  const after = await saved();
  assert.deepEqual(after.nodes.content.nodes.map((n) => n.id), ['n-utho11', 'n-leder']);
  assert.deepEqual(after.relationships.content.relationships, []);

  await session.undo();
  assert.deepEqual((await saved()).nodes.content.nodes, nodesFile.nodes);
  assert.deepEqual((await saved()).relationships.content, relationshipsFile);
});
