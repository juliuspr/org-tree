// A live reload that fails (#30): the session reports the error and then the
// Scenario it still holds, so a view waiting for the Scenario after an error
// (the Tables view puts typed values back) is not left waiting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScenarioSession } from '../app/scenario-session.js';
import { startTestServer } from './helpers/server.js';

test('a failed reload reports the error, then the Scenario as held', async () => {
  const server = await startTestServer({
    scenarios: [{ id: 'now', name: 'Nåsituasjon', files: { nodes: { nodes: [] }, relationships: { relationships: [] }, signals: { signals: [] } } }],
  });
  const realFetch = globalThis.fetch;
  globalThis.fetch = (path, options) => realFetch(path.startsWith('/') ? server.url + path : path, options);
  try {
    const reports = [];
    const session = createScenarioSession('now', {
      onChange: (scenario) => reports.push(['change', scenario]),
      onError: (problem) => reports.push(['error', problem.kind]),
    });
    await session.load();
    globalThis.fetch = () => Promise.reject(new Error('offline'));
    await session.diskChanged({ scenario: 'now', file: 'nodes', version: 'another-version' });
    assert.deepEqual(reports.map(([kind]) => kind), ['error', 'change']);
    assert.equal(reports[0][1], 'failed');
    assert.equal(reports[1][1], session.scenario);
  } finally {
    globalThis.fetch = realFetch;
    await server.close();
  }
});
