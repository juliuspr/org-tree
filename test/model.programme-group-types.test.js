// A Programme group's Programme types, for labels such as the presentation
// card's "Kirkemusikk · BA, MA, VU".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nodeType, programmeGroupTypes } from '../app/model/index.js';

test("nodeType of a Programme group is its Programmes' types, joined in Programme type list order", () => {
  const scenario = {
    programmeTypes: ['BA', 'MA', 'VU'],
    nodes: [
      { id: 'n-g', kind: 'programme_group', name: 'Kirkemusikk' },
      { id: 'n-empty', kind: 'programme_group', name: 'Tom' },
      { id: 'n-vu', kind: 'programme', name: 'A', programmeType: 'VU', group: 'n-g' },
      { id: 'n-ba', kind: 'programme', name: 'B', programmeType: 'BA', group: 'n-g' },
    ],
  };
  assert.equal(nodeType(scenario, scenario.nodes[0]), 'BA, VU');
  assert.equal(nodeType(scenario, scenario.nodes[1]), null);
  assert.equal(nodeType(scenario, scenario.nodes[3]), 'BA');
});

test("a Programme group's types are its Programmes' types, distinct and in the order of the Scenario's list", () => {
  const scenario = {
    programmeTypes: ['BA', 'MA', 'VU', 'Other'],
    nodes: [
      { id: 'n-g', kind: 'programme_group', name: 'Kirkemusikk' },
      { id: 'n-empty', kind: 'programme_group', name: 'Tom' },
      { id: 'n-vu', kind: 'programme', name: 'Kirkemusikk', programmeType: 'VU', group: 'n-g' },
      { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-g' },
      { id: 'n-ba2', kind: 'programme', name: 'Orgel', programmeType: 'BA', group: 'n-g' },
      { id: 'n-ma', kind: 'programme', name: 'Jazz', programmeType: 'MA' },
    ],
    relationships: [],
    signals: [],
  };
  assert.deepEqual(programmeGroupTypes(scenario, 'n-g'), ['BA', 'VU']);
  assert.deepEqual(programmeGroupTypes(scenario, 'n-empty'), []);
});
