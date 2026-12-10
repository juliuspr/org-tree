// Edits made in the Tables view (#30) go through the Scenario session like
// canvas edits: saved at once to the real server, and covered by undo and redo.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fteFromPercentText, programmeLedger, updateNode } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: [],
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'n-sl', kind: 'role', name: 'Studieleder Jazz', roleType: 'Studieleder', fte: 0.5 },
    { id: 'n-p', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 10 },
  ],
};
const relationshipsFile = { relationships: [{ id: 'r-1', type: 'responsible_for', from: 'n-sl', to: 'n-p' }] };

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

const nodesOnDisk = async () => (await (await server.get('/api/scenarios/now')).json()).files.nodes.content.nodes;
const ledgerRow = () => programmeLedger(session.scenario).sections[0];

test('a ledger edit of name, students and FTE share is saved, then undone and redone', async () => {
  const fte = fteFromPercentText('62.5').value;
  await session.commit(updateNode(session.scenario, 'n-p', { name: 'Jazz utøvende', students: 14 }));
  await session.commit(updateNode(session.scenario, 'n-sl', { fte }));
  assert.deepEqual(notices, []);

  const saved = await nodesOnDisk();
  assert.deepEqual(saved.map((n) => [n.name, n.students, n.fte]), [['Studieleder Jazz', undefined, 0.625], ['Jazz utøvende', 14, undefined]]);
  assert.equal(ledgerRow().students, 14);
  assert.equal(ledgerRow().fte, 0.625);

  await session.undo();
  assert.equal((await nodesOnDisk())[0].fte, 0.5);
  assert.equal((await nodesOnDisk())[1].students, 14);

  await session.undo();
  assert.deepEqual(await nodesOnDisk(), nodesFile.nodes);

  await session.redo();
  await session.redo();
  assert.deepEqual((await nodesOnDisk()).map((n) => [n.name, n.students, n.fte]), [['Studieleder Jazz', undefined, 0.625], ['Jazz utøvende', 14, undefined]]);
  assert.deepEqual(notices, []);
});

test('clearing the students removes the field from the file', async () => {
  await session.commit(updateNode(session.scenario, 'n-p', { students: undefined }));
  assert.equal('students' in (await nodesOnDisk())[1], false);
  assert.equal(ledgerRow().rows[0].students, 0);
});
