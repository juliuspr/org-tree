import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenarioFromFiles, validateScenario } from '../app/model/index.js';

test('assembles a Scenario from its file contents', () => {
  const files = {
    nodes: {
      bodyTypes: ['Komité'],
      roleTypes: ['Rektor'],
      programmeTypes: ['BA', 'PhD'],
      nodes: [{ id: 'n-1', kind: 'body', name: 'Styret', bodyType: 'Komité' }],
    },
    relationships: { relationships: [] },
    signals: { signals: [{ id: 's-1', name: 'Complaint', pathways: [] }] },
  };
  assert.deepEqual(scenarioFromFiles(files), {
    bodyTypes: ['Komité'],
    roleTypes: ['Rektor'],
    programmeTypes: ['BA', 'PhD'],
    unitTypes: ['Seksjon', 'Fagseksjon'],
    nodes: [{ id: 'n-1', kind: 'body', name: 'Styret', bodyType: 'Komité' }],
    relationships: [],
    signals: [{ id: 's-1', name: 'Complaint', pathways: [] }],
    areas: [],
  });
});

test('missing files or lists assemble to an empty, valid Scenario (Programme types get the defaults)', () => {
  const scenario = scenarioFromFiles({});
  assert.deepEqual(scenario, { bodyTypes: [], roleTypes: [], programmeTypes: ['BA', 'MA', 'VU', 'Other'], unitTypes: ['Seksjon', 'Fagseksjon'], nodes: [], relationships: [], signals: [], areas: [] });
  assert.deepEqual(validateScenario(scenario), []);
});
