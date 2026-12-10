// Adding and deleting a Programme from the ledger (#32) goes through the
// Scenario session to the real server: saved, then undone and redone.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { addProgramme, deleteProgramme } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'n-a', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder' },
    { id: 'n-pu', kind: 'body', name: 'PU', bodyType: 'Programutvalg' },
    { id: 'n-p', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
  ],
};
const relationshipsFile = { relationships: [{ id: 'r-1', type: 'responsible_for', from: 'n-a', to: 'n-p' }] };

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

const onDisk = async () => (await server.get('/api/scenarios/now').then((r) => r.json())).files;
const names = (files) => files.nodes.content.nodes.map((n) => n.name);
const links = (files) => files.relationships.content.relationships.map((r) => [r.from, r.to]);

test('a new Programme is saved with its Relationships, and undo and redo take it away and bring it back', async () => {
  await session.commit(addProgramme(session.scenario, { name: 'Orgel', programmeType: 'MA', students: 4, studieleder: 'n-a', programutvalg: 'n-pu' }));
  assert.deepEqual(notices, []);
  let files = await onDisk();
  assert.deepEqual(names(files), ['Studieleder A', 'PU', 'Jazz', 'Orgel']);
  assert.equal(files.nodes.content.nodes[3].students, 4);
  assert.equal(links(files).length, 3);

  await session.undo();
  files = await onDisk();
  assert.deepEqual(names(files), ['Studieleder A', 'PU', 'Jazz']);
  assert.equal(links(files).length, 1);

  await session.redo();
  assert.deepEqual(names(await onDisk()), ['Studieleder A', 'PU', 'Jazz', 'Orgel']);
});

test('a deleted Programme and its Relationships are gone from disk; undo brings both back', async () => {
  await session.commit(deleteProgramme(session.scenario, 'n-p'));
  assert.deepEqual(notices, []);
  let files = await onDisk();
  assert.deepEqual(names(files), ['Studieleder A', 'PU']);
  assert.deepEqual(links(files), []);

  await session.undo();
  files = await onDisk();
  assert.deepEqual(names(files), ['Studieleder A', 'PU', 'Jazz']);
  assert.deepEqual(links(files), [['n-a', 'n-p']]);
});
