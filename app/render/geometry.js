// Pure canvas geometry for arrows between boxes (a Node, or a Programme
// group's frame). No imports, so it runs in the page and under node:test.

/**
 * Where the ray from a box's centre towards `toward` leaves the box of `size`,
 * `margin` px outside it, so an arrow ends at a Node's or a frame's edge.
 */
export function toEdge(centre, size, toward, margin = 2) {
  const dx = toward.x - centre.x;
  const dy = toward.y - centre.y;
  if (dx === 0 && dy === 0) return centre;
  const scale = 1 / Math.max(Math.abs(dx) / (size.width / 2 + margin), Math.abs(dy) / (size.height / 2 + margin));
  return { x: centre.x + dx * scale, y: centre.y + dy * scale };
}

/**
 * A quadratic curve from the box centred at `a` (of `sizeA`) to the one at
 * `b` (of `sizeB`), bent sideways by `bend` px. It starts and ends at the
 * boxes' edges, `margin` px outside them, where the line between their
 * centres crosses them; the bend is taken from there, so a wide frame's curve
 * does not loop back into it. When one box holds the other (a Programme
 * group's frame and one of its Programmes), the curve runs straight up and
 * down between the inner box's top and the outer box's top edge, across the
 * frame's title strip. Returns { start, control, end, mid }, `mid` being the
 * curve's midpoint.
 */
export function arrowCurve(a, sizeA, b, sizeB, bend, margin = 2) {
  let start = toEdge(a, sizeA, b, margin);
  let end = toEdge(b, sizeB, a, margin);
  if (holds(a, sizeA, b, sizeB)) [start, end] = nested(a, sizeA, b, sizeB, margin);
  else if (holds(b, sizeB, a, sizeA)) [end, start] = nested(b, sizeB, a, sizeA, margin);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy) || 1;
  const control = { x: (start.x + end.x) / 2 - (dy / length) * bend, y: (start.y + end.y) / 2 + (dx / length) * bend };
  const mid = { x: (start.x + 2 * control.x + end.x) / 4, y: (start.y + 2 * control.y + end.y) / 4 };
  return { start, control, end, mid };
}

/** Whether the box centred at `outer` (of `outerSize`) holds the whole box at `inner`. */
function holds(outer, outerSize, inner, innerSize) {
  return (
    Math.abs(inner.x - outer.x) + innerSize.width / 2 <= outerSize.width / 2 &&
    Math.abs(inner.y - outer.y) + innerSize.height / 2 <= outerSize.height / 2
  );
}

/** The ends of an arrow between an outer box and an inner one it holds: [on the outer's top edge, on the inner's top]. */
function nested(outer, outerSize, inner, innerSize, margin) {
  return [
    { x: inner.x, y: outer.y - outerSize.height / 2 - margin },
    { x: inner.x, y: inner.y - innerSize.height / 2 - margin },
  ];
}
