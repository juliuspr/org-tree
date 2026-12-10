// Duplicating a Programme in a Programme group (Option-drag) makes a copy
// outside the group, so the copy does not silently join it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duplicateNode, programmesOf } from '../app/model/index.js';

test('a duplicate of a Programme in a Programme group is not in the group', () => {
  const scenario = {
    programmeTypes: ['BA', 'MA'],
    nodes: [
      { id: 'n-g', kind: 'programme_group', name: 'Kirkemusikk' },
      { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-g' },
    ],
    relationships: [],
    signals: [],
  };
  const { scenario: after, node } = duplicateNode(scenario, 'n-ba', { x: 10, y: 20 });
  assert.equal('group' in node, false);
  assert.equal(node.programmeType, 'BA');
  assert.deepEqual(programmesOf(after, 'n-g').map((n) => n.id), ['n-ba']);
});
