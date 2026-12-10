// nodeLabel for a Programme group (#25): its Programmes' types, distinct and
// in the order of the Scenario's Programme type list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nodeLabel } from '../app/model/index.js';

const group = { id: 'g', kind: 'programme_group', name: 'Kirkemusikk' };

test('a Programme group shows its Programmes\' types, distinct and in list order', () => {
  const scenario = {
    programmeTypes: ['BA', 'MA', 'VU', 'Other'],
    nodes: [
      group,
      { id: 'p1', kind: 'programme', name: 'Kirkemusikk', programmeType: 'VU', group: 'g' },
      { id: 'p2', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'g' },
      { id: 'p3', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA', group: 'g' },
      { id: 'p4', kind: 'programme', name: 'Kirkemusikk orgel', programmeType: 'BA', group: 'g' },
      { id: 'p5', kind: 'programme', name: 'Elsewhere', programmeType: 'Other' },
    ],
  };
  assert.equal(nodeLabel(scenario, group), 'Kirkemusikk (BA, MA, VU)');
});

test('an empty Programme group shows its name alone', () => {
  assert.equal(nodeLabel({ nodes: [group] }, group), 'Kirkemusikk');
});
