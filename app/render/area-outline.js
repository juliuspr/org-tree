// The outline drawn for each Area (see docs/adr/0007-areas-are-not-nodes.md),
// from the layout: it reads positions and sizes and never changes them.
//
// Each member's box (a Node, a Programme made taller by its Variants, or a
// Programme group's frame) is padded by AREA_PADDING, a little more than half
// the gap between neighbours in a row, so there is room around the members
// and a padded box still never reaches a Node that is not a member. Edges a little out of line are evened
// out first, so the outline doesn't wobble.
//
// The shape is the smallest stepped shape around the padded boxes with no
// dents: every row and every column crosses it once (an orthogonal convex
// hull). It is low at the sides and tall where members stack up. Members that
// share no row or column are joined by a step. Then each Node that is not a
// member and reaches the shape's edge is bitten out, padded like a member; one
// lying wholly inside stays covered, so the shape has no holes. Where the
// bites split it, a strip CORRIDOR wide joins the pieces again.
//
// The shape is worked out on a grid of the boxes' edges, and given as the
// loops of its outline.
import { membersOfArea } from '../model/index.js';
import { boxSize, GAP_X } from './layout.js';

export const AREA_PADDING = 22;

const CORRIDOR = GAP_X / 2; // a joining strip's width
const EVEN = AREA_PADDING; // edges closer than this are evened out

/**
 * The outline of each of `areas` in `layout`, in the same order:
 * [{ id, loops, label }]. `loops` are the outline's closed loops of corner
 * points { x, y }, clockwise, the first point not repeated; one loop unless a
 * corner pinches the shape. `label` is the top left of the shape, or null when
 * no member is drawn.
 */
export function areaOutlines(layout, areas = []) {
  return areas.map((area) => {
    const members = membersOfArea(area).filter((id) => layout.positions.has(id));
    if (members.length === 0) return { id: area.id, loops: [], label: null };
    const drawn = members.map((id) => drawnBox(layout, id));
    const boxes = evenedOut(drawn.map((box) => padded(box)));
    const others = [...layout.positions.keys()].filter((id) => !members.includes(id)).map((id) => drawnBox(layout, id));
    // A Node drawn inside a member (a member group's Programme, a Programme's Variant) or around one is no obstacle.
    const obstacles = others.filter((box) => !drawn.some((member) => contains(member, box) || contains(box, member)));
    const loops = outlineOf(shapeOf(boxes, obstacles));
    return { id: area.id, loops, label: topLeft(loops) };
  });
}

function drawnBox(layout, id) {
  const { x, y } = layout.positions.get(id);
  const { width, height } = boxSize(layout, id);
  return { x: x - width / 2, y: y - height / 2, width, height };
}

function padded({ x, y, width, height }, by = AREA_PADDING) {
  return { x: x - by, y: y - by, width: width + 2 * by, height: height + 2 * by };
}

/** The shape around `boxes`, as a grid, with `obstacles` bitten out. */
function shapeOf(boxes, obstacles) {
  // The stepped shape with no dents, joining pieces that share no row or column.
  let grid = gridOf(boxes);
  for (;;) {
    fillRowsAndColumns(grid);
    const pieces = piecesOf(grid);
    if (pieces.length === 1) break;
    grid = gridOf([...rectsOf(grid), ...join(pieces, obstacles)], boxes);
  }

  // Bite out the obstacles that reach the edge. A bite can reach into a member's
  // padding, so the members' boxes are put back whole after.
  const near = obstacles.filter((box) => overlap(box, bounds(rectsOf(grid))));
  const bites = near.map((box) => padded(box));
  grid = gridOf(rectsOf(grid), [...boxes, ...bites.flatMap((bite) => [bite, padded(bite, 1)])]);
  const reachesEdge = (bite) => !cellsIn(grid, padded(bite, 1)).every(([i, j]) => grid.on[j][i]);
  for (const bite of bites.filter((bite) => cellsIn(grid, bite).some(([i, j]) => grid.on[j][i]) && reachesEdge(bite))) {
    for (const [i, j] of cellsIn(grid, bite)) grid.on[j][i] = 0;
  }
  for (const box of boxes) for (const [i, j] of cellsIn(grid, box)) grid.on[j][i] = 1;

  // Join what the bites split.
  for (let pieces = piecesOf(grid); pieces.length > 1; pieces = piecesOf(grid)) {
    grid = gridOf([...rectsOf(grid), ...join(pieces, obstacles)]);
  }
  return grid;
}

/**
 * Even out the boxes' edges that are close but not in line: each top moves up
 * to the highest top near it, each bottom down to the lowest bottom near it,
 * and the same for left and right sides. Boxes only grow.
 */
function evenedOut(boxes) {
  const lines = (values, outwards) => {
    const sorted = [...values].sort((a, b) => a - b);
    const groups = [];
    for (const v of sorted) {
      if (groups.length && v - groups.at(-1).at(-1) < EVEN) groups.at(-1).push(v);
      else groups.push([v]);
    }
    return (v) => outwards(groups.find((g) => g.includes(v)));
  };
  const top = lines(boxes.map((b) => b.y), (g) => g[0]);
  const bottom = lines(boxes.map((b) => b.y + b.height), (g) => g.at(-1));
  const left = lines(boxes.map((b) => b.x), (g) => g[0]);
  const right = lines(boxes.map((b) => b.x + b.width), (g) => g.at(-1));
  return boxes.map((b) => {
    const [x, y] = [left(b.x), top(b.y)];
    return { x, y, width: right(b.x + b.width) - x, height: bottom(b.y + b.height) - y };
  });
}

// The grid: the cells between the sorted edges `xs` and `ys` of some boxes,
// `on[j][i]` 1 for the cell from xs[i] to xs[i + 1] and ys[j] to ys[j + 1]
// that is in the shape.

/** The grid of `rects`, all on, with the edges of `extra` too (boxes whose cells are looked up later). */
function gridOf(rects, extra = []) {
  const edges = (key, size) => [...new Set([...rects, ...extra].flatMap((r) => [r[key], r[key] + r[size]]).map(tidy))].sort((a, b) => a - b);
  const grid = { xs: edges('x', 'width'), ys: edges('y', 'height') };
  grid.on = grid.ys.slice(1).map(() => new Uint8Array(grid.xs.length - 1));
  for (const rect of rects) for (const [i, j] of cellsIn(grid, rect)) grid.on[j][i] = 1;
  return grid;
}

const tidy = (v) => Math.round(v * 1000) / 1000;

/** The cells [i, j] of `grid` within `rect`. */
function cellsIn({ xs, ys }, rect) {
  const span = (lines, from, to) => {
    const [a, b] = [lines.indexOf(tidy(from)), lines.indexOf(tidy(to))];
    if (a === -1 || b === -1) throw new Error('a box whose edges are not in the grid');
    return Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k);
  };
  const columns = span(xs, rect.x, rect.x + rect.width);
  return span(ys, rect.y, rect.y + rect.height).flatMap((j) => columns.map((i) => [i, j]));
}

/** The grid's cells that are on, as boxes: a run of cells along a row is one box. */
function rectsOf({ xs, ys, on }) {
  const rects = [];
  on.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (!row[i]) continue;
      const from = i;
      while (row[i + 1]) i++;
      rects.push({ x: xs[from], y: ys[j], width: xs[i + 1] - xs[from], height: ys[j + 1] - ys[j] });
    }
  });
  return rects;
}

/** Fill every row and every column from its first cell on to its last, until nothing changes. */
function fillRowsAndColumns({ on }) {
  const fill = (length, get, set) => {
    let first = -1;
    let last = -1;
    for (let k = 0; k < length; k++) if (get(k)) [first, last] = [first === -1 ? k : first, k];
    let changed = false;
    for (let k = first + 1; k < last; k++) if (!get(k)) changed = set(k) || true;
    return changed;
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (const row of on) changed = fill(row.length, (i) => row[i], (i) => (row[i] = 1, true)) || changed;
    for (let i = 0; i < on[0].length; i++) changed = fill(on.length, (j) => on[j][i], (j) => (on[j][i] = 1, true)) || changed;
  }
}

/** The grid's pieces: cells that are on, joined side to side, each as its boxes. */
function piecesOf(grid) {
  const { on } = grid;
  const seen = on.map((row) => new Uint8Array(row.length));
  const pieces = [];
  on.forEach((row, j0) =>
    row.forEach((cell, i0) => {
      if (!cell || seen[j0][i0]) return;
      const piece = [];
      const stack = [[i0, j0]];
      seen[j0][i0] = 1;
      while (stack.length) {
        const [i, j] = stack.pop();
        piece.push(cellBox(grid, i, j));
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [ni, nj] = [i + di, j + dj];
          if (on[nj]?.[ni] && !seen[nj][ni]) {
            seen[nj][ni] = 1;
            stack.push([ni, nj]);
          }
        }
      }
      pieces.push(piece);
    }),
  );
  return pieces;
}

function cellBox({ xs, ys }, i, j) {
  return { x: xs[i], y: ys[j], width: xs[i + 1] - xs[i], height: ys[j + 1] - ys[j] };
}

/** The strip joining the two nearest of `pieces`, as the boxes of its legs. */
function join(pieces, obstacles) {
  let best = null;
  for (const [p, a] of pieces.entries()) {
    for (const b of pieces.slice(p + 1)) {
      for (const boxA of a) {
        for (const boxB of b) {
          const g = gap(boxA, boxB);
          if (!best || g < best.gap) best = { gap: g, a: boxA, b: boxB };
        }
      }
    }
  }
  return corridor(best.a, best.b, obstacles);
}

function bounds(rects) {
  const left = Math.min(...rects.map((b) => b.x));
  const top = Math.min(...rects.map((b) => b.y));
  const right = Math.max(...rects.map((b) => b.x + b.width));
  const bottom = Math.max(...rects.map((b) => b.y + b.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function overlap(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function contains(outer, inner) {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
}

/** How far apart two boxes are, across and down. */
function gap(a, b) {
  const across = Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width));
  const down = Math.max(0, b.y - (a.y + a.height), a.y - (b.y + b.height));
  return across + down;
}

/**
 * A strip from box `a` to box `b`, as the boxes of its legs: of the routes
 * below, the one crossing the fewest `obstacles`, then the shortest.
 */
function corridor(a, b, obstacles) {
  const centre = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  const [p, q] = [centre(a), centre(b)];
  const routes = [];
  // Straight, where the boxes face each other wide enough for it.
  const [left, right] = [Math.max(a.x, b.x), Math.min(a.x + a.width, b.x + b.width)];
  if (right - left >= CORRIDOR) routes.push([{ x: (left + right) / 2, y: p.y }, { x: (left + right) / 2, y: q.y }]);
  const [top, bottom] = [Math.max(a.y, b.y), Math.min(a.y + a.height, b.y + b.height)];
  if (bottom - top >= CORRIDOR) routes.push([{ x: p.x, y: (top + bottom) / 2 }, { x: q.x, y: (top + bottom) / 2 }]);
  // One bend, either way round.
  routes.push([p, { x: q.x, y: p.y }, q], [p, { x: p.x, y: q.y }, q]);
  // Round the side: just past both boxes, below, above, right or left.
  const below = Math.max(a.y + a.height, b.y + b.height) + CORRIDOR / 2;
  const above = Math.min(a.y, b.y) - CORRIDOR / 2;
  const after = Math.max(a.x + a.width, b.x + b.width) + CORRIDOR / 2;
  const before = Math.min(a.x, b.x) - CORRIDOR / 2;
  for (const y of [below, above]) routes.push([p, { x: p.x, y }, { x: q.x, y }, q]);
  for (const x of [after, before]) routes.push([p, { x, y: p.y }, { x, y: q.y }, q]);

  const legsOf = (points) => points.slice(1).map((to, k) => leg(points[k], to));
  const length = (points) => points.slice(1).reduce((sum, to, k) => sum + Math.abs(to.x - points[k].x) + Math.abs(to.y - points[k].y), 0);
  const scored = routes.map((points) => {
    const legs = legsOf(points);
    return { legs, length: length(points), crossings: obstacles.filter((o) => legs.some((l) => overlap(l, o))).length };
  });
  scored.sort((r, s) => r.crossings - s.crossings || r.length - s.length);
  return scored[0].legs;
}

/** A straight leg from `from` to `to`, CORRIDOR wide, reaching half that past each end so bends are filled. */
function leg(from, to) {
  const half = CORRIDOR / 2;
  return {
    x: Math.min(from.x, to.x) - half,
    y: Math.min(from.y, to.y) - half,
    width: Math.abs(to.x - from.x) + CORRIDOR,
    height: Math.abs(to.y - from.y) + CORRIDOR,
  };
}

/**
 * The loops of the grid's outline, clockwise on screen (y down), with only
 * the corners kept. Each cell side between a cell that is on and one that is
 * off is an edge, going round the cell clockwise; where two loops meet at a
 * corner, a loop turns right, keeping to its own cells.
 */
function outlineOf({ xs, ys, on }) {
  const isOn = (i, j) => Boolean(on[j]?.[i]);
  const from = new Map(); // "i,j" → edges starting there
  const add = (a, b) => {
    const key = `${a[0]},${a[1]}`;
    if (!from.has(key)) from.set(key, []);
    from.get(key).push({ a, b, used: false });
  };
  on.forEach((row, j) =>
    row.forEach((cell, i) => {
      if (!cell) return;
      if (!isOn(i, j - 1)) add([i, j], [i + 1, j]);
      if (!isOn(i + 1, j)) add([i + 1, j], [i + 1, j + 1]);
      if (!isOn(i, j + 1)) add([i + 1, j + 1], [i, j + 1]);
      if (!isOn(i - 1, j)) add([i, j + 1], [i, j]);
    }),
  );
  const loops = [];
  for (const edges of from.values()) {
    for (const start of edges) {
      if (start.used) continue;
      const points = [];
      let edge = start;
      while (!edge.used) {
        edge.used = true;
        points.push(edge.a);
        const heading = [edge.b[0] - edge.a[0], edge.b[1] - edge.a[1]];
        const next = from.get(`${edge.b[0]},${edge.b[1]}`).filter((e) => !e.used || e === start);
        // A right turn first (clockwise on screen), then straight on, then left.
        const turn = (e) => heading[0] * (e.b[1] - e.a[1]) - heading[1] * (e.b[0] - e.a[0]);
        next.sort((e, f) => turn(f) - turn(e));
        edge = next[0] ?? start;
      }
      loops.push(corners(points).map(([i, j]) => ({ x: xs[i], y: ys[j] })));
    }
  }
  return loops;
}

/** The points of a loop where it turns. */
function corners(points) {
  return points.filter((point, k) => {
    const before = points[(k - 1 + points.length) % points.length];
    const after = points[(k + 1) % points.length];
    return (point[0] - before[0]) * (after[1] - point[1]) !== (point[1] - before[1]) * (after[0] - point[0]);
  });
}

function topLeft(loops) {
  const points = loops.flat();
  if (points.length === 0) return null;
  return points.reduce((best, p) => (p.y < best.y || (p.y === best.y && p.x < best.x) ? p : best));
}
