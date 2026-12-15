import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrangeNodes } from '../app/model/index.js';

// Drawn boxes: centre x, y and size, as the layout draws them.
const box = (x, y, width = 168, height = 60) => ({ x, y, width, height });

const nodesFile = () => ({
  nodes: [
    { id: 'a', kind: 'role', name: 'A' },
    { id: 'b', kind: 'role', name: 'B', position: { x: 300, y: 40 } },
    { id: 'c', kind: 'role', name: 'C' },
    { id: 'other', kind: 'role', name: 'Other' },
  ],
});
const drawn = { a: box(0, 0), b: box(300, 40), c: box(100, -20), other: box(999, 999) };
const positionOf = (file, id) => file.nodes.find((n) => n.id === id).position;

test('align top moves each selected Node to the top edge of the highest one and pins it', () => {
  const before = nodesFile();
  const after = arrangeNodes(before, ['a', 'b', 'c'], 'top', drawn);
  assert.deepEqual(positionOf(after, 'a'), { x: 0, y: -20 });
  assert.deepEqual(positionOf(after, 'b'), { x: 300, y: -20 });
  assert.deepEqual(positionOf(after, 'c'), { x: 100, y: -20 });
  assert.equal(positionOf(after, 'other'), undefined, 'Nodes outside the selection are left alone');
  assert.deepEqual(before, nodesFile(), 'the original Nodes file is left untouched');
});

test('align left moves each selected Node to the left edge of the leftmost one', () => {
  const after = arrangeNodes(nodesFile(), ['a', 'b', 'c'], 'left', drawn);
  assert.deepEqual(positionOf(after, 'a'), { x: 0, y: 0 });
  assert.deepEqual(positionOf(after, 'b'), { x: 0, y: 40 });
  assert.deepEqual(positionOf(after, 'c'), { x: 0, y: -20 });
});

test('aligning lines up edges, so a larger box lines up with its edge, not its centre', () => {
  const after = arrangeNodes(nodesFile(), ['a', 'b'], 'left', { a: box(0, 0), b: box(500, 0, 368, 100) });
  // a's left edge is -84; b is 368 wide, so its centre goes to -84 + 184.
  assert.deepEqual(positionOf(after, 'b'), { x: 100, y: 0 });
  const top = arrangeNodes(nodesFile(), ['a', 'b'], 'top', { a: box(0, 0), b: box(500, 200, 368, 100) });
  assert.deepEqual(positionOf(top, 'b'), { x: 500, y: 20 });
});

test('spacing evenly across keeps the outermost two and makes the gaps between edges equal', () => {
  const after = arrangeNodes(nodesFile(), ['a', 'b', 'c'], 'spaceX', { a: box(0, 0), b: box(600, 40), c: box(150, -20) });
  assert.deepEqual(positionOf(after, 'a'), { x: 0, y: 0 });
  assert.deepEqual(positionOf(after, 'c'), { x: 300, y: -20 }, 'only x changes');
  assert.deepEqual(positionOf(after, 'b'), { x: 600, y: 40 });
});

test('spacing evenly uses equal gaps between edges when the boxes differ in size', () => {
  // a spans -84..84, c 916..1084: 1168 in all, 736 of it boxes, so two gaps of 216.
  const after = arrangeNodes(nodesFile(), ['a', 'b', 'c'], 'spaceX', { a: box(0, 0), b: box(300, 0, 400), c: box(1000, 0) });
  assert.deepEqual(positionOf(after, 'b'), { x: 500, y: 0 });
});

test('spacing evenly down keeps the top and bottom Nodes and spaces the rest by y', () => {
  const after = arrangeNodes(nodesFile(), ['a', 'b', 'c'], 'spaceY', { a: box(0, 0), b: box(50, 300), c: box(-40, 30) });
  assert.deepEqual(positionOf(after, 'a'), { x: 0, y: 0 });
  assert.deepEqual(positionOf(after, 'c'), { x: -40, y: 150 });
  assert.deepEqual(positionOf(after, 'b'), { x: 50, y: 300 });
});

test('aligning needs two Nodes and spacing evenly three; with fewer nothing changes', () => {
  const before = nodesFile();
  assert.deepEqual(arrangeNodes(before, ['a', 'b'], 'spaceX', drawn), before);
  assert.deepEqual(arrangeNodes(before, ['a'], 'top', drawn), before);
});

test('a Programme group moves with its Programmes, and a selected Programme of a selected group is left to the group', () => {
  const file = {
    nodes: [
      { id: 'g', kind: 'programme_group', name: 'G' },
      { id: 'p1', kind: 'programme', name: 'P1', group: 'g' },
      { id: 'p2', kind: 'programme', name: 'P2', group: 'g', position: { x: 200, y: 500 } },
      { id: 'r', kind: 'role', name: 'R' },
    ],
  };
  // The frame is around p1 (0, 500) and p2 (200, 500): 392 × 116, centred at (100, 489).
  const at = { g: box(100, 489, 392, 116), p1: box(0, 500), p2: box(200, 500), r: box(600, 0) };
  const after = arrangeNodes(file, ['g', 'p2', 'r'], 'top', at);
  // The frame's top (431) goes to r's top edge (-30): everything in it moves up 461.
  assert.deepEqual(positionOf(after, 'g'), { x: 100, y: 28 });
  assert.deepEqual(positionOf(after, 'p1'), { x: 0, y: 39 });
  assert.deepEqual(positionOf(after, 'p2'), { x: 200, y: 39 });
  assert.deepEqual(positionOf(after, 'r'), { x: 600, y: 0 });
});
