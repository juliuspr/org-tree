// Two arrows between the same nearby Nodes, bent opposite ways, stay apart:
// each has its own start, end and arrowhead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowCurve } from '../app/render/geometry.js';

const NODE = { width: 168, height: 60 };

test('two arrows between adjacent Nodes, bent +28 and -28, start and end at different points', () => {
  const role = { x: 0, y: 0 };
  const body = { x: 196, y: 0 };
  const one = arrowCurve(role, NODE, body, NODE, 28);
  const other = arrowCurve(role, NODE, body, NODE, -28);
  const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  assert.ok(apart(one.start, other.start) > 20, `starts ${JSON.stringify([one.start, other.start])}`);
  assert.ok(apart(one.end, other.end) > 20, `ends ${JSON.stringify([one.end, other.end])}`);
});
