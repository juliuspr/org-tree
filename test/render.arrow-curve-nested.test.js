// An arrow between a Programme group's frame and one of its own Programmes,
// which sits inside the frame: it crosses the frame's title strip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowCurve } from '../app/render/geometry.js';

const NODE = { width: 168, height: 60 };
// Three Programmes at x = -196, 0, 196 (y = 0) in a frame with 12 px padding
// and a 22 px title strip: the frame's top is at y = -64.
const FRAME = { width: 584, height: 106 };
const frameCentre = { x: 0, y: -11 };
const FRAME_TOP = -64;

const point = ({ start, control, end }, t) => ({
  x: (1 - t) ** 2 * start.x + 2 * t * (1 - t) * control.x + t ** 2 * end.x,
  y: (1 - t) ** 2 * start.y + 2 * t * (1 - t) * control.y + t ** 2 * end.y,
});
const inside = (p, centre, size) => Math.abs(p.x - centre.x) < size.width / 2 && Math.abs(p.y - centre.y) < size.height / 2;

for (const x of [-196, 0, 196]) {
  const programme = { x, y: 0 };
  test(`an arrow between a frame and its Programme at x = ${x} runs from the frame's top edge to the Programme's top, either way`, () => {
    for (const bend of [-44, 0, 28]) {
      const down = arrowCurve(frameCentre, FRAME, programme, NODE, bend, { nested: true });
      assert.equal(down.start.x, x);
      assert.equal(down.start.y, FRAME_TOP - 2);
      assert.equal(down.end.x, x);
      assert.equal(down.end.y, -NODE.height / 2 - 2);
      assert.ok(down.end.y - down.start.y >= 30, 'long enough to read');
      const up = arrowCurve(programme, NODE, frameCentre, FRAME, bend, { nested: true });
      assert.deepEqual([up.start, up.end], [down.end, down.start]);
      for (let i = 0; i <= 100; i++) assert.ok(!inside(point(down, i / 100), programme, NODE), 'stays out of the Programme');
    }
  });
}
