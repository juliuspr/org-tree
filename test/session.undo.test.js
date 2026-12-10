// Undo and redo through the Scenario session against the real server: an
// undone edit is saved like any edit, a refused edit leaves no step behind,
// and a reload from disk clears the history and says so.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { addNode, pinNode, updateNode } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = { bodyTypes: [], nodes: [{ id: 'n-rector', kind: 'role', name: 'Rektor' }] };

let server;
let session;
let notices;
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
  // The session fetches the page's own origin: send it to the test server.
  globalThis.fetch = (path, options) => realFetch(path.startsWith('/') ? server.url + path : path, options);
  notices = [];
  session = createScenarioSession('now', { onChange() {}, onError: (problem) => notices.push(problem) });
  await session.load();
});
afterEach(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

const nodesOnDisk = async () => (await (await server.get('/api/scenarios/now')).json()).files.nodes;
const rename = (name) => session.commit(updateNode(session.scenario, 'n-rector', { name }));

test('undo saves the Scenario before the last edit; redo saves the edit again', async () => {
  assert.equal(session.canUndo, false);
  await rename('Prorektor');
  assert.equal(session.canUndo, true);

  await session.undo();
  assert.equal((await nodesOnDisk()).content.nodes[0].name, 'Rektor');
  assert.equal(session.canUndo, false);
  assert.equal(session.canRedo, true);

  await session.redo();
  assert.equal((await nodesOnDisk()).content.nodes[0].name, 'Prorektor');
  assert.equal(session.canRedo, false);
});

test('a merged commit joins the step before it', async () => {
  const added = addNode(session.scenario, { kind: 'unit', name: 'Avdeling' });
  session.commit(added.scenario);
  await session.commit(pinNode(session.scenario, added.node.id, { x: 10, y: 20 }), { merge: true });

  await session.undo();
  assert.deepEqual((await nodesOnDisk()).content.nodes, nodesFile.nodes);
  assert.equal(session.canUndo, false);
});

test('an edit the server refuses leaves nothing to undo', async () => {
  await rename('Prorektor');
  await session.commit({ ...session.scenario, nodes: [...session.scenario.nodes, { id: 'bad', kind: 'nonsense' }] });
  assert.equal(notices.at(-1).kind, 'invalid');

  await session.undo(); // steps back over the rename, not into the refused edit
  assert.equal(session.scenario.nodes.length, 1);
  assert.equal((await nodesOnDisk()).content.nodes[0].name, 'Rektor');
});

test('a change on disk clears the history and reports it', async () => {
  await rename('Prorektor');
  const onDisk = await nodesOnDisk();
  const written = await server.send('PUT', '/api/scenarios/now/files/nodes', {
    version: onDisk.version,
    content: updateNode(onDisk.content, 'n-rector', { name: 'Rektor (Claude)' }),
  });
  assert.equal(written.status, 200);

  await session.diskChanged({ scenario: 'now', file: 'nodes', version: (await nodesOnDisk()).version });
  assert.equal(session.scenario.nodes[0].name, 'Rektor (Claude)');
  assert.equal(session.canUndo, false);
  assert.deepEqual(notices.at(-1), { kind: 'reloaded', historyCleared: true });
});

test('a change on disk with nothing to undo says nothing', async () => {
  const onDisk = await nodesOnDisk();
  await server.send('PUT', '/api/scenarios/now/files/nodes', {
    version: onDisk.version,
    content: updateNode(onDisk.content, 'n-rector', { name: 'Rektor (Claude)' }),
  });
  await session.diskChanged({ scenario: 'now', file: 'nodes', version: (await nodesOnDisk()).version });
  assert.equal(session.scenario.nodes[0].name, 'Rektor (Claude)');
  assert.deepEqual(notices, []);
});

test('a save conflict clears the history and reports both in one notice', async () => {
  await rename('Prorektor');
  const onDisk = await nodesOnDisk();
  await server.send('PUT', '/api/scenarios/now/files/nodes', {
    version: onDisk.version,
    content: updateNode(onDisk.content, 'n-rector', { name: 'Rektor (Claude)' }),
  });
  await rename('Viserektor'); // based on the old version: conflict

  assert.equal(notices.length, 1);
  assert.equal(notices[0].kind, 'conflict');
  assert.equal(notices[0].historyCleared, true);
  assert.equal(session.canUndo, false);
  assert.equal(session.scenario.nodes[0].name, 'Rektor (Claude)');
});
