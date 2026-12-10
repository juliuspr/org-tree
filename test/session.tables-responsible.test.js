// Moving Programmes between Studieleder and Programutvalg in the ledger (#31)
// goes through the Scenario session to the real server: saved, then undone and redone.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { partiesOf, setResponsible } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'n-a', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder' },
    { id: 'n-b', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder' },
    { id: 'n-pu', kind: 'body', name: 'PU', bodyType: 'Programutvalg' },
    { id: 'n-g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'n-p', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
    { id: 'n-q', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'n-g' },
  ],
};
const relationshipsFile = {
  relationships: [
    { id: 'r-1', type: 'responsible_for', from: 'n-a', to: 'n-p' },
    { id: 'r-2', type: 'responsible_for', from: 'n-a', to: 'n-g' },
  ],
};

let server;
let session;
let notices;
const realFetch = globalThis.fetch;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [{ id: 'now', name: 'Nåsituasjon', files: { nodes: nodesFile, relationships: relationshipsFile, signals: { signals: [] } } }],
  });
  globalThis.fetch = (path, options) => realFetch(path.startsWith('/') ? server.url + path : path, options);
  notices = [];
  session = createScenarioSession('now', { onChange() {}, onError: (problem) => notices.push(problem) });
  await session.load();
});
afterEach(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

const onDisk = async () => (await (await server.get('/api/scenarios/now')).json()).files.relationships.content.relationships;
const pairs = (relationships) => relationships.map((r) => [r.from, r.to]).sort();

test('moving a Programme and a Programme group is saved, then undone and redone', async () => {
  await session.commit(setResponsible(session.scenario, 'n-p', 'studieleder', 'n-b'));
  await session.commit(setResponsible(session.scenario, 'n-g', 'programutvalg', 'n-pu'));
  assert.deepEqual(notices, []);
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g'], ['n-b', 'n-p'], ['n-pu', 'n-g']]);
  assert.equal(partiesOf(session.scenario, 'n-q').programutvalg.id, 'n-pu');

  await session.undo();
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g'], ['n-b', 'n-p']]);
  await session.undo();
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g'], ['n-a', 'n-p']]);
  await session.redo();
  await session.redo();
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g'], ['n-b', 'n-p'], ['n-pu', 'n-g']]);
});

test('choosing nobody removes the Responsible for from disk', async () => {
  await session.commit(setResponsible(session.scenario, 'n-p', 'studieleder', null));
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g']]);
});

test('a group edit over direct links on its Programmes is one undo step', async () => {
  await session.commit({
    ...session.scenario,
    relationships: [...session.scenario.relationships, { id: 'r-3', type: 'responsible_for', from: 'n-a', to: 'n-q' }],
  });
  await session.commit(setResponsible(session.scenario, 'n-g', 'studieleder', 'n-b'));
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-p'], ['n-b', 'n-g']]);
  await session.undo();
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g'], ['n-a', 'n-p'], ['n-a', 'n-q']]);
});
