// Arrows between boxes on the canvas: a Node, or a wide Programme group frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowCurve } from '../app/render/geometry.js';

const NODE = { width: 168, height: 60 };
// A frame around three Programmes side by side: 2 × 196 + 168 + 2 × 12 wide,
// 60 + 2 × 12 + a 22 px title strip high, its centre 11 px above theirs.
const FRAME = { width: 584, height: 106 };
const frameCentre = { x: 0, y: -11 };

const point = ({ start, control, end }, t) => ({
  x: (1 - t) ** 2 * start.x + 2 * t * (1 - t) * control.x + t ** 2 * end.x,
  y: (1 - t) ** 2 * start.y + 2 * t * (1 - t) * control.y + t ** 2 * end.y,
});
const inside = (p, centre, size) => Math.abs(p.x - centre.x) < size.width / 2 && Math.abs(p.y - centre.y) < size.height / 2;
const samples = (curve) => Array.from({ length: 101 }, (_, i) => point(curve, i / 100));

test('an arrow from a wide frame to a neighbour stays outside both boxes, however it bends', () => {
  const neighbour = { x: 416, y: 0 };
  for (const bend of [-44, -28, 0, 28, 44]) {
    for (const [a, sizeA, b, sizeB] of [
      [frameCentre, FRAME, neighbour, NODE],
      [neighbour, NODE, frameCentre, FRAME],
    ]) {
      const curve = arrowCurve(a, sizeA, b, sizeB, bend);
      const strays = samples(curve).filter((p) => inside(p, a, sizeA) || inside(p, b, sizeB));
      assert.equal(strays.length, 0, `bend ${bend} from (${a.x}, ${a.y}): ${strays.length} points inside a box`);
      // The arrowhead points into the target.
      const heading = { x: curve.end.x - curve.control.x, y: curve.end.y - curve.control.y };
      assert.ok(heading.x * (b.x - curve.end.x) + heading.y * (b.y - curve.end.y) > 0, `bend ${bend}: arrowhead points away`);
    }
  }
});

test('an arrow leaves each box at its edge, a margin outside it', () => {
  // On the box's outline grown by the margin: as far out as that on one axis, no further on the other.
  const onOutline = (p, centre, size, margin) => {
    const fx = Math.abs(p.x - centre.x) / (size.width / 2 + margin);
    const fy = Math.abs(p.y - centre.y) / (size.height / 2 + margin);
    return Math.abs(Math.max(fx, fy) - 1) < 1e-9;
  };
  const neighbour = { x: 416, y: 0 };
  for (const bend of [-44, 0, 44]) {
    const curve = arrowCurve(frameCentre, FRAME, neighbour, NODE, bend, { margin: 3 });
    assert.ok(onOutline(curve.start, frameCentre, FRAME, 3), `bend ${bend}: start ${JSON.stringify(curve.start)}`);
    assert.ok(curve.start.x > FRAME.width / 2, `bend ${bend}: starts on the frame's side facing the neighbour`);
    assert.ok(onOutline(curve.end, neighbour, NODE, 3), `bend ${bend}: end ${JSON.stringify(curve.end)}`);
  }
});
