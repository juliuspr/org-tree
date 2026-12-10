import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinNode, pinNodes, unpinNode } from '../app/model/index.js';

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

test('pinning several Nodes at once stores each position and leaves the others alone', () => {
  const before = nodesFile();
  const after = pinNodes(before, { 'n-ceo': { x: 1.4, y: 2.6 }, 'n-unit': { x: -5, y: 7 }, 'n-gone': { x: 0, y: 0 } });
  assert.deepEqual(after.nodes, [
    { id: 'n-ceo', kind: 'role', name: 'Rektor', position: { x: 1, y: 3 } },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling', position: { x: -5, y: 7 } },
  ]);
  assert.deepEqual(before, nodesFile());
  assert.deepEqual(pinNodes(before, {}), before);
});
