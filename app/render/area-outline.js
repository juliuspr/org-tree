// The outline drawn for each Area (see docs/adr/0007-areas-are-not-nodes.md),
// from the layout: it reads positions and sizes and never changes them.
//
// Each member's box (a Node, a Programme made taller by its Variants, or a
// Programme group's frame) is padded by AREA_PADDING. Members whose padded
// boxes touch or overlap make one island, drawn as one box around them all so
// its edge is straight even where they sit a little out of line. The padding
// is half the gap between neighbours in a row, so neighbours' boxes just touch,
// and a padded box never covers a Node that is not a member.
//
// Islands far apart are joined by narrow corridors, nearest first (a minimum
// spanning tree), so an Area reads as one region however scattered it is. A
// corridor runs straight, bends once, or goes round the side, whichever
// crosses the fewest Nodes that are not members.
import { membersOfArea } from '../model/index.js';
import { boxSize, GAP_X } from './layout.js';

export const AREA_PADDING = GAP_X / 2;

const TOUCHING = 0.5; // padded boxes this close count as touching (layout positions are not exact)
const CORRIDOR = AREA_PADDING; // a corridor's width

/**
 * The outline of each of `areas` in `layout`, in the same order:
 * [{ id, islands: [{ members, box }], corridors, label }].
 * An island lists its member ids and its box { x, y, width, height } (x, y the
 * top left; drawn with rounded corners) around their padded boxes.
 * `corridors` are boxes joining the islands into one shape. `label` is the top
 * left of the topmost island (the leftmost of those at the same height), or
 * null when no member is drawn. Islands and their members are in the Area's
 * member order.
 */
export function areaOutlines(layout, areas = []) {
  return areas.map((area) => {
    const members = membersOfArea(area).filter((id) => layout.positions.has(id));
    const boxes = new Map(members.map((id) => [id, paddedBox(layout, id)]));
    const islands = islandsOf(members, boxes);
    const others = [...layout.positions.keys()].filter((id) => !boxes.has(id)).map((id) => drawnBox(layout, id));
    // A Node drawn inside an island (a member group's Programme, a Programme's Variant) is no obstacle.
    const obstacles = others.filter((box) => !islands.some((island) => overlap(island.box, box)));
    return { id: area.id, islands, corridors: corridorsBetween(islands, obstacles), label: labelAnchor(islands.map((i) => i.box)) };
  });
}

function drawnBox(layout, id) {
  const { x, y } = layout.positions.get(id);
  const { width, height } = boxSize(layout, id);
  return { x: x - width / 2, y: y - height / 2, width, height };
}

function paddedBox(layout, id) {
  const { x, y, width, height } = drawnBox(layout, id);
  return { x: x - AREA_PADDING, y: y - AREA_PADDING, width: width + 2 * AREA_PADDING, height: height + 2 * AREA_PADDING };
}

/**
 * Group `members` into islands of touching boxes, each as one box around its
 * members. An island's box can reach another island, so those merge too.
 */
function islandsOf(members, boxes) {
  let islands = members.map((id) => ({ members: [id], box: boxes.get(id) }));
  for (let merged = true; merged; ) {
    merged = false;
    for (const [i, a] of islands.entries()) {
      const j = islands.findIndex((b, k) => k > i && touch(a.box, b.box));
      if (j === -1) continue;
      const b = islands[j];
      islands[i] = { members: [...a.members, ...b.members], box: around([a.box, b.box]) };
      islands = islands.filter((_, k) => k !== j);
      merged = true;
      break;
    }
  }
  // In the Area's member order.
  const order = (id) => members.indexOf(id);
  for (const island of islands) island.members.sort((x, y) => order(x) - order(y));
  return islands.sort((a, b) => order(a.members[0]) - order(b.members[0]));
}

function around(boxes) {
  const left = Math.min(...boxes.map((b) => b.x));
  const top = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function touch(a, b) {
  return a.x <= b.x + b.width + TOUCHING && b.x <= a.x + a.width + TOUCHING && a.y <= b.y + b.height + TOUCHING && b.y <= a.y + a.height + TOUCHING;
}

function overlap(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** The corridors joining `islands`: the nearest pairs first, until all are one (Kruskal). */
function corridorsBetween(islands, obstacles) {
  const pairs = [];
  for (const [i, a] of islands.entries()) for (const [j, b] of islands.entries()) if (i < j) pairs.push({ i, j, gap: gap(a.box, b.box) });
  pairs.sort((p, q) => p.gap - q.gap);
  const joinedTo = islands.map((_, i) => i);
  const root = (i) => (joinedTo[i] === i ? i : root(joinedTo[i]));
  const corridors = [];
  for (const { i, j } of pairs) {
    if (root(i) === root(j)) continue;
    joinedTo[root(j)] = root(i);
    corridors.push(...corridor(islands[i].box, islands[j].box, obstacles));
  }
  return corridors;
}

/** How far apart two boxes are, across and down. */
function gap(a, b) {
  const across = Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width));
  const down = Math.max(0, b.y - (a.y + a.height), a.y - (b.y + b.height));
  return across + down;
}

/**
 * The corridor from box `a` to box `b`, as the boxes of its legs: of the
 * routes below, the one crossing the fewest `obstacles`, then the shortest.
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
  const crossings = (legs) => obstacles.filter((o) => legs.some((l) => overlap(l, o))).length;
  const length = (points) => points.slice(1).reduce((sum, to, k) => sum + Math.abs(to.x - points[k].x) + Math.abs(to.y - points[k].y), 0);
  const scored = routes.map((points) => ({ legs: legsOf(points), length: length(points) }));
  for (const route of scored) route.crossings = crossings(route.legs);
  scored.sort((r, s) => r.crossings - s.crossings || r.length - s.length);
  return scored[0].legs;
}

/** A straight leg from `from` to `to`, CORRIDOR wide, reaching half that past each end so bends are filled. */
function leg(from, to) {
  const half = CORRIDOR / 2;
  const left = Math.min(from.x, to.x) - half;
  const top = Math.min(from.y, to.y) - half;
  return { x: left, y: top, width: Math.abs(to.x - from.x) + CORRIDOR, height: Math.abs(to.y - from.y) + CORRIDOR };
}

function labelAnchor(boxes) {
  if (boxes.length === 0) return null;
  const top = boxes.reduce((best, box) => (box.y < best.y || (box.y === best.y && box.x < best.x) ? box : best));
  return { x: top.x, y: top.y };
}
