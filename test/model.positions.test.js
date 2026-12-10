import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinNode, unpinNode } from '../app/model/index.js';

const nodesFile = () => ({
  bodyTypes: ['Komité'],
  nodes: [
    { id: 'n-ceo', kind: 'role', name: 'Rektor' },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling', position: { x: 10, y: 20 } },
  ],
});

test('pinning a Node stores its position, rounded to whole units, in the Nodes file', () => {
  const before = nodesFile();
  const after = pinNode(before, 'n-ceo', { x: 120.4, y: -33.6 });
  assert.deepEqual(after, {
    bodyTypes: ['Komité'],
    nodes: [
      { id: 'n-ceo', kind: 'role', name: 'Rektor', position: { x: 120, y: -34 } },
      { id: 'n-unit', kind: 'unit', name: 'Avdeling', position: { x: 10, y: 20 } },
    ],
  });
  assert.deepEqual(before, nodesFile(), 'the original Nodes file is left untouched');
});

test('unpinning a Node removes its position so it returns to the automatic layout', () => {
  const before = nodesFile();
  const after = unpinNode(before, 'n-unit');
  assert.deepEqual(after.nodes, [
    { id: 'n-ceo', kind: 'role', name: 'Rektor' },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
  ]);
  assert.deepEqual(after.bodyTypes, ['Komité']);
  assert.deepEqual(before, nodesFile(), 'the original Nodes file is left untouched');
});
