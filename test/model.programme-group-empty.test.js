// An empty Programme group (#26): it stays valid with its Relationships, and
// when its last Programme leaves it is pinned where its frame was drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinEmptiedGroups, removeNode, updateNode, validateScenario } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: ['Utvalg'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-group', position: { x: 0, y: 0 } },
    { id: 'n-ma', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA', group: 'n-group', position: { x: 200, y: 0 } },
    { id: 'n-pu', kind: 'body', name: 'PU', bodyType: 'Utvalg' },
    { id: 'n-group', kind: 'programme_group', name: 'Kirkemusikk' },
  ],
  relationships: [{ id: 'r1', type: 'responsible_for', from: 'n-pu', to: 'n-group' }],
  signals: [],
});

// Where the layout draws each Node: the group's frame is centred at x 100.
const drawnAt = new Map([
  ['n-ba', { x: 0, y: 0 }],
  ['n-ma', { x: 200, y: 0 }],
  ['n-group', { x: 100.4, y: -11 }],
]);

test('removing the last Programme leaves a valid empty group with its Relationships, pinned at its frame centre', () => {
  const before = scenario();
  const after = pinEmptiedGroups(before, removeNode(removeNode(before, 'n-ba'), 'n-ma'), drawnAt);
  const group = after.nodes.find((n) => n.id === 'n-group');
  assert.deepEqual(group.position, { x: 100, y: -11 });
  assert.deepEqual(after.relationships.map((r) => r.id), ['r1']);
  assert.deepEqual(validateScenario(after), []);
});

test('only a group that has just lost its last Programme is pinned, and a stale pinned position is replaced by the frame centre', () => {
  const before = scenario();
  const oneLeft = pinEmptiedGroups(before, removeNode(before, 'n-ba'), drawnAt);
  assert.equal(oneLeft.nodes.find((n) => n.id === 'n-group').position, undefined);

  const pinned = { ...before, nodes: before.nodes.map((n) => (n.id === 'n-group' ? { ...n, position: { x: 5, y: 6 } } : n)) };
  const both = removeNode(removeNode(pinned, 'n-ba'), 'n-ma');
  assert.deepEqual(pinEmptiedGroups(pinned, both, drawnAt).nodes.find((n) => n.id === 'n-group').position, { x: 100, y: -11 });

  const removedAlready = pinEmptiedGroups(before, removeNode(before, 'n-group'), drawnAt);
  assert.equal(removedAlready.nodes.some((n) => n.id === 'n-group'), false);
});

test('taking the last Programme out of its group by Remove from group also empties it', () => {
  const before = scenario();
  const without = updateNode(updateNode(before, 'n-ba', { group: undefined }), 'n-ma', { group: undefined });
  assert.deepEqual(pinEmptiedGroups(before, without, drawnAt).nodes.find((n) => n.id === 'n-group').position, { x: 100, y: -11 });
});
