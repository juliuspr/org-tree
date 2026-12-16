// Selecting several Nodes, through the pure helpers: Shift-click toggling
// and the Nodes a Shift-drag box touches.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nodesInBox, toggleInSelection } from '../app/selection.js';

test('toggling adds a Node to the selection, or takes it out if it is in it', () => {
  assert.deepEqual(toggleInSelection([], 'a'), ['a']);
  assert.deepEqual(toggleInSelection(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggleInSelection(['a', 'b'], 'a'), ['b']);
});

test('the box catches every Node it touches, however it was drawn', () => {
  const size = { width: 100, height: 40 }; // Nodes span centre ± 50 × ± 20
  const positions = new Map([
    ['inside', { x: 0, y: 0 }],
    ['edge', { x: 140, y: 0 }], // left side at 90
    ['outside', { x: 300, y: 0 }],
    ['below', { x: 0, y: 200 }],
  ]);
  const box = { x1: -10, y1: -10, x2: 95, y2: 10 };
  assert.deepEqual(nodesInBox(positions, box, size), ['inside', 'edge']);
  // Drawn from bottom right to top left: the same box.
  assert.deepEqual(nodesInBox(positions, { x1: 95, y1: 10, x2: -10, y2: -10 }, size), ['inside', 'edge']);
  assert.deepEqual(nodesInBox(positions, { x1: 500, y1: 500, x2: 600, y2: 600 }, size), []);
});

test('a Shift-drag box can give each Node its own size: a tall Programme, a small Variant circle', () => {
  const positions = new Map([
    ['tall', { x: 0, y: 0 }],
    ['chip', { x: 0, y: 30 }],
  ]);
  const sizes = { tall: { width: 100, height: 100 }, chip: { width: 18, height: 18 } };
  const box = { x1: -10, y1: 45, x2: 10, y2: 48 }; // below the chip, inside the tall box
  assert.deepEqual(nodesInBox(positions, box, (id) => sizes[id]), ['tall']);
});
