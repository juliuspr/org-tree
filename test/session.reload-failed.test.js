// A live reload that fails (#30): the session reports the error and then the
// Scenario it still holds, so a view waiting for the Scenario after an error
// (the Tables view puts typed values back) is not left waiting. A failed
// read has a kind of its own, `loadFailed`: only a failed save is `failed`,
// so a view only puts back what the user typed when a save failed.
// A view whose onChange throws must not stop later live updates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

const files = { nodes: { nodes: [] }, relationships: { relationships: [] }, signals: { signals: [] } };

async function withSession(handlers, run) {
  const server = await startTestServer({ scenarios: [{ id: 'now', name: 'Nåsituasjon', files }] });
  const realFetch = globalThis.fetch;
  globalThis.fetch = (path, options) => realFetch(path.startsWith('/') ? server.url + path : path, options);
  try {
    const session = createScenarioSession('now', handlers);
    await session.load();
    await run(session, { realFetch, server });
  } finally {
    globalThis.fetch = realFetch;
    await server.close();
  }
}

test('a failed reload reports the error as loadFailed, then the Scenario as held', async () => {
  const reports = [];
  await withSession(
    { onChange: (scenario) => reports.push(['change', scenario]), onError: (problem) => reports.push(['error', problem.kind]) },
    async (session) => {
      globalThis.fetch = () => Promise.reject(new Error('offline'));
      await session.diskChanged({ scenario: 'now', file: 'nodes', version: 'another-version' });
      assert.deepEqual(reports.map(([kind]) => kind), ['error', 'change']);
      assert.equal(reports[0][1], 'loadFailed');
      assert.equal(reports[1][1], session.scenario);
    },
  );
});

test('a failed save is still reported as failed', async () => {
  const kinds = [];
  await withSession({ onChange() {}, onError: (problem) => kinds.push(problem.kind) }, async (session) => {
    globalThis.fetch = () => Promise.reject(Object.assign(new Error('offline'), { status: 500 }));
    await session.commit({ ...session.scenario, nodes: [{ id: 'n-1', kind: 'role', name: 'A' }] });
    assert.deepEqual(kinds, ['failed']);
  });
});

test('a view whose onChange throws does not stop later live updates', async () => {
  let throwing = true;
  const shown = [];
  await withSession(
    {
      onChange: (scenario) => {
        shown.push(scenario);
        if (throwing) throw new Error('view broke');
      },
      onError() {},
    },
    async (session, { realFetch }) => {
      globalThis.fetch = () => Promise.reject(new Error('offline'));
      await session.reload(); // fails, then onChange throws
      throwing = false;
      globalThis.fetch = realFetch;
      shown.length = 0;
      await session.reload();
      assert.ok(shown.length >= 1, 'the session still reloads and reports');
    },
  );
});

test('a view that throws after a good read is not reported as a failed load, and the history notice still comes', async () => {
  const kinds = [];
  let throwing = false;
  await withSession(
    {
      onChange: () => {
        if (throwing) throw new Error('view broke');
      },
      onError: (problem) => kinds.push(problem.kind),
    },
    async (session, { server }) => {
      await session.commit({ ...session.scenario, nodes: [{ id: 'n-1', kind: 'role', name: 'A' }] });
      await session.settled();
      throwing = true;
      kinds.length = 0;
      await session.reload();
      assert.deepEqual(kinds, ['reloaded']);
    },
  );
});
