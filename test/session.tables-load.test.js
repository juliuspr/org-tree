// Edits made in the Studieleder load table and the Role sheet (#33) go through
// the Scenario session: FTE share and Undervisere are saved, and "remove"
// removes only the Responsible for; each is undone and redone.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { removeResponsibleFor, roleSheet, studiederLoad, updateNode } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: [],
  roleTypes: ['Studieleder', 'Fagkontakt', 'Programkontakt'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'n-sl', kind: 'role', name: 'Studieleder Jazz', roleType: 'Studieleder', fte: 0.5 },
    { id: 'n-fk', kind: 'role', name: 'Fagkontakt Jazz', roleType: 'Fagkontakt', fte: 0.1 },
    { id: 'n-pk', kind: 'role', name: 'Programkontakt Jazz', roleType: 'Programkontakt', fte: 0.1 },
    { id: 'n-p', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 10 },
  ],
};
const relationshipsFile = {
  relationships: [
    { id: 'r-1', type: 'responsible_for', from: 'n-sl', to: 'n-p' },
    { id: 'r-2', type: 'advises', from: 'n-fk', to: 'n-sl' },
    { id: 'r-3', type: 'responsible_for', from: 'n-pk', to: 'n-p' },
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

const onDisk = async () => (await (await server.get('/api/scenarios/now')).json()).files;
const loadRow = () => studiederLoad(session.scenario).rows[0];

test('Undervisere set in the load table are saved, and undone and redone; blank clears them', async () => {
  await session.commit(updateNode(session.scenario, 'n-sl', { teachers: 3 }));
  assert.equal((await onDisk()).nodes.content.nodes[0].teachers, 3);
  assert.equal(loadRow().values.teachers, 3);
  assert.equal(loadRow().values.overhead, 2); // the Fagkontakt and the Programkontakt; the Fagkontakt deals with the Undervisere
  await session.undo();
  assert.equal('teachers' in (await onDisk()).nodes.content.nodes[0], false);
  await session.redo();
  assert.equal((await onDisk()).nodes.content.nodes[0].teachers, 3);
  await session.commit(updateNode(session.scenario, 'n-sl', { teachers: undefined }));
  assert.equal('teachers' in (await onDisk()).nodes.content.nodes[0], false);
  assert.deepEqual(notices, []);
});

test('Undervisere that are not a whole number are refused and the Scenario goes back', async () => {
  await session.commit(updateNode(session.scenario, 'n-sl', { teachers: 2.5 }));
  assert.equal(notices.length, 1);
  assert.equal(notices[0].kind, 'invalid');
  assert.equal(session.scenario.nodes[0].teachers, undefined);
  assert.equal('teachers' in (await onDisk()).nodes.content.nodes[0], false);
});

test('"remove" in the Role sheet saves a Scenario without that Responsible for only, and undo brings it back', async () => {
  await session.commit(removeResponsibleFor(session.scenario, 'n-sl', 'n-p'));
  const files = await onDisk();
  assert.deepEqual(files.relationships.content.relationships.map((r) => r.id), ['r-2', 'r-3']);
  assert.deepEqual(files.nodes.content.nodes, nodesFile.nodes); // the Programme and the Roles stay
  assert.deepEqual(roleSheet(session.scenario, 'n-sl').rows, []);
  assert.deepEqual(roleSheet(session.scenario, 'n-pk').rows.map((r) => r.programme.id), ['n-p']);
  await session.undo();
  assert.deepEqual((await onDisk()).relationships.content.relationships.map((r) => r.id), ['r-1', 'r-2', 'r-3']);
  assert.deepEqual(notices, []);
});
