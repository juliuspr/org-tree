// Being in a Programme group is part of the formal structure: a Hop between a
// Programme group and one of its own Programmes is not Off-structure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHops } from '../app/model/index.js';

const scenario = {
  nodes: [
    { id: 'n-stud', kind: 'stakeholder', name: 'Studenter' },
    { id: 'n-g', kind: 'programme_group', name: 'Kirkemusikk' },
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-g' },
    { id: 'n-jazz', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
  ],
  relationships: [{ id: 'r-s', type: 'stakeholder_of', from: 'n-stud', to: 'n-g' }],
  signals: [],
};

const classify = (...stops) =>
  classifyHops(scenario, { hops: stops.slice(1).map((to, i) => ({ from: stops[i], to, channel: 'email' })) });

test('a Hop from a Programme group to one of its own Programmes is on-structure', () => {
  const [, down] = classify('n-stud', 'n-g', 'n-ba');
  assert.equal(down.offStructure, false);
});

test('a Hop from a Programme to its own Programme group is on-structure', () => {
  const [up] = classify('n-ba', 'n-g');
  assert.equal(up.offStructure, false);
});

test('a Hop from a Programme group to a Programme outside it stays Off-structure', () => {
  const [hop] = classify('n-g', 'n-jazz');
  assert.equal(hop.offStructure, true);
});
