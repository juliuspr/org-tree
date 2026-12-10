// Only a frame and one of its own Programmes get the arrow across the title
// strip: a Node that merely lies over a frame (pinned there, not a member)
// gets an ordinary arrow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowCurve } from '../app/render/geometry.js';

const NODE = { width: 168, height: 60 };
const FRAME = { width: 584, height: 106 };
const frameCentre = { x: 0, y: -11 };

test('a Node lying over a frame without being its Programme does not get the title-strip arrow', () => {
  const over = { x: -196, y: 0 };
  for (const [a, sizeA, b, sizeB] of [
    [frameCentre, FRAME, over, NODE],
    [over, NODE, frameCentre, FRAME],
  ]) {
    const { start, end } = arrowCurve(a, sizeA, b, sizeB, 28);
    assert.ok(!(start.x === over.x && end.x === over.x), `not the vertical arrow: ${JSON.stringify([start, end])}`);
  }
});

test('the title-strip arrow is asked for with `nested`', () => {
  const programme = { x: -196, y: 0 };
  const { start, end } = arrowCurve(frameCentre, FRAME, programme, NODE, 28, { nested: true });
  assert.deepEqual([start, end], [
    { x: -196, y: -66 },
    { x: -196, y: -32 },
  ]);
});
