// A click in the dependency matrix (#34) goes through the Scenario session to the real server:
// saved, then undone and redone.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { toggleResponsible } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder', 'Fagkontakt'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'n-a', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder' },
    { id: 'n-fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt' },
    { id: 'n-g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'n-p', kind: 'programme', name: 'Komposisjon BA', programmeType: 'BA', group: 'n-g' },
    { id: 'n-q', kind: 'programme', name: 'Komposisjon MA', programmeType: 'BA', group: 'n-g' },
  ],
};
const relationshipsFile = { relationships: [{ id: 'r-1', type: 'responsible_for', from: 'n-a', to: 'n-g' }] };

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

test('a contact added to a grouped Programme is saved on the group, then undone and redone', async () => {
  await session.commit(toggleResponsible(session.scenario, 'n-q', 'n-fk'));
  assert.deepEqual(notices, []);
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g'], ['n-fk', 'n-g']]);
  await session.undo();
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g']]);
  await session.redo();
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g'], ['n-fk', 'n-g']]);
});

test('a group-wide removal in the matrix is saved, then undone and redone', async () => {
  await session.commit(toggleResponsible(session.scenario, 'n-q', 'n-fk'));
  await session.commit(toggleResponsible(session.scenario, 'n-p', 'n-fk')); // a filled cell of a grouped Programme: removes the group's Responsible for
  assert.deepEqual(notices, []);
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g']]);
  await session.undo();
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g'], ['n-fk', 'n-g']]);
  await session.redo();
  assert.deepEqual(pairs(await onDisk()), [['n-a', 'n-g']]);
});
