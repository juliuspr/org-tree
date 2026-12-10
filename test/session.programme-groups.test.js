// Programme groups (#23) through the Scenario session against the real
// server: grouping, regrouping, ungrouping and moving a group are saved, and
// each can be undone and redone.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { groupProgrammes, moveNodes, updateNode } from '../app/model/index.js';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: [],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', position: { x: 0, y: 0 } },
    { id: 'n-ma', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA', position: { x: 0, y: 80 } },
  ],
};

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

test('grouping Programmes is saved, and undo and redo save the Scenario before and after it', async () => {
  const { scenario, group } = groupProgrammes(session.scenario, ['n-ba', 'n-ma'], 'Kirkemusikk');
  await session.commit(scenario);
  assert.deepEqual(notices, []);
  assert.deepEqual((await nodesOnDisk()).map((n) => n.group), [group.id, group.id, undefined]);

  await session.undo();
  assert.deepEqual(await nodesOnDisk(), nodesFile.nodes);

  await session.redo();
  assert.deepEqual(await nodesOnDisk(), scenario.nodes);
});

test('removing a Programme from its group and moving a group can each be undone', async () => {
  const { scenario: grouped, group } = groupProgrammes(session.scenario, ['n-ba', 'n-ma'], 'Kirkemusikk');
  await session.commit(grouped);

  await session.commit(updateNode(session.scenario, 'n-ma', { group: undefined }));
  assert.equal((await nodesOnDisk())[1].group, undefined);
  await session.undo();
  assert.equal((await nodesOnDisk())[1].group, group.id);

  const drawnAt = { 'n-ba': { x: 0, y: 0 }, 'n-ma': { x: 0, y: 80 }, [group.id]: { x: 0, y: 30 } };
  await session.commit(moveNodes(session.scenario, [group.id], { x: 50, y: 0 }, drawnAt));
  assert.deepEqual((await nodesOnDisk()).map((n) => n.position), [{ x: 50, y: 0 }, { x: 50, y: 80 }, { x: 50, y: 30 }]);
  await session.undo();
  assert.deepEqual(await nodesOnDisk(), grouped.nodes);
  assert.deepEqual(notices, []);
});
