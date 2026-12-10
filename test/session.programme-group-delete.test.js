// Deleting a Programme group (#26) through the Scenario session against the
// real server: with the copy option it is saved, and undo brings back the group
// and its Relationships and takes away the copies.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { groupProgrammes, removeNode } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: ['Utvalg'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', position: { x: 0, y: 0 } },
    { id: 'n-ma', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA', position: { x: 0, y: 80 } },
    { id: 'n-pu', kind: 'body', name: 'PU', bodyType: 'Utvalg' },
  ],
};

let server;
let session;
const realFetch = globalThis.fetch;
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
  globalThis.fetch = (path, options) => realFetch(path.startsWith('/') ? server.url + path : path, options);
  session = createScenarioSession('now', { onChange() {}, onError: () => {} });
  await session.load();
});
afterEach(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

const saved = async () => (await (await server.get('/api/scenarios/now')).json()).files;

test('deleting a Programme group without the copy option is saved and can be undone', async () => {
  const { scenario: grouped, group } = groupProgrammes(session.scenario, ['n-ba', 'n-ma'], 'Kirkemusikk');
  await session.commit({ ...grouped, relationships: [{ id: 'r1', type: 'responsible_for', from: 'n-pu', to: group.id }] });
  const before = await saved();

  await session.commit(removeNode(session.scenario, group.id));
  assert.deepEqual((await saved()).relationships.content.relationships, []);

  await session.undo();
  assert.deepEqual((await saved()).relationships.content, before.relationships.content);
  assert.deepEqual((await saved()).nodes.content, before.nodes.content);
});

test('deleting a Programme group with the copy option is saved and can be undone', async () => {
  const { scenario: grouped, group } = groupProgrammes(session.scenario, ['n-ba', 'n-ma'], 'Kirkemusikk');
  const withRelationship = { ...grouped, relationships: [{ id: 'r1', type: 'responsible_for', from: 'n-pu', to: group.id }] };
  await session.commit(withRelationship);
  const before = await saved();

  await session.commit(removeNode(session.scenario, group.id, { copyResponsibleFor: true }));
  const after = await saved();
  assert.deepEqual(after.relationships.content.relationships.map((r) => [r.from, r.to]), [['n-pu', 'n-ba'], ['n-pu', 'n-ma']]);
  assert.ok(after.nodes.content.nodes.every((n) => n.group === undefined));

  await session.undo();
  assert.deepEqual((await saved()).relationships.content, before.relationships.content);
  assert.deepEqual((await saved()).nodes.content, before.nodes.content);
});
