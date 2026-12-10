import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenarioFromFiles, validateScenario } from '../app/model/index.js';

test('assembles a Scenario from its three file contents', () => {
  const files = {
    nodes: {
      bodyTypes: ['Komité'],
      roleTypes: ['Rektor'],
      nodes: [{ id: 'n-1', kind: 'body', name: 'Styret', bodyType: 'Komité' }],
    },
    relationships: { relationships: [] },
    signals: { signals: [{ id: 's-1', name: 'Complaint', pathways: [] }] },
  };
  assert.deepEqual(scenarioFromFiles(files), {
    bodyTypes: ['Komité'],
    roleTypes: ['Rektor'],
    nodes: [{ id: 'n-1', kind: 'body', name: 'Styret', bodyType: 'Komité' }],
    relationships: [],
    signals: [{ id: 's-1', name: 'Complaint', pathways: [] }],
  });
});

test('missing files or lists assemble to an empty, valid Scenario', () => {
  const scenario = scenarioFromFiles({});
  assert.deepEqual(scenario, { bodyTypes: [], roleTypes: [], nodes: [], relationships: [], signals: [] });
  assert.deepEqual(validateScenario(scenario), []);
});
