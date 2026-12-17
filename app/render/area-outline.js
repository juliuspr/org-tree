// The outline drawn for each Area (see docs/adr/0007-areas-are-not-nodes.md),
// from the layout: it reads positions and sizes and never changes them.
//
// Each member's box (a Node, a Programme made taller by its Variants, or a
// Programme group's frame) is padded by AREA_PADDING. Members whose padded
// boxes touch or overlap make one island; members far apart make several.
// The padding is half the gap between neighbours in a row, so neighbours'
// boxes just touch, and a padded box never covers a Node that is not a member.
import { membersOfArea } from '../model/index.js';
import { boxSize, GAP_X } from './layout.js';

export const AREA_PADDING = GAP_X / 2;

const TOUCHING = 0.5; // padded boxes this close count as touching (layout positions are not exact)

/**
 * The outline of each of `areas` in `layout`, in the same order:
 * [{ id, islands: [{ members, boxes, joints }], label }].
 * An island lists its member ids, their padded boxes { x, y, width, height }
 * (x, y the top left; drawn with rounded corners) and `joints`: boxes that
 * fill the rounded corners where two of its boxes meet, so they read as one
 * shape. Each joint lies within the boxes it joins. `label` is the top left of
 * the topmost box (the leftmost of those at the same height), or null when no
 * member is drawn. Islands and their members are in the Area's member order.
 */
export function areaOutlines(layout, areas = []) {
  return areas.map((area) => {
    const members = membersOfArea(area).filter((id) => layout.positions.has(id));
    const boxes = new Map(members.map((id) => [id, paddedBox(layout, id)]));
    const islands = islandsOf(members, boxes);
    return { id: area.id, islands, label: labelAnchor([...boxes.values()]) };
  });
}

function paddedBox(layout, id) {
  const { x, y } = layout.positions.get(id);
  const { width, height } = boxSize(layout, id);
  return {
    x: x - width / 2 - AREA_PADDING,
    y: y - height / 2 - AREA_PADDING,
    width: width + 2 * AREA_PADDING,
    height: height + 2 * AREA_PADDING,
  };
}

/** Group `members` into islands of touching boxes. */
function islandsOf(members, boxes) {
  const islandOf = new Map(members.map((id) => [id, id]));
  const root = (id) => (islandOf.get(id) === id ? id : root(islandOf.get(id)));
  const pairs = [];
  for (const [i, a] of members.entries()) {
    for (const b of members.slice(i + 1)) {
      if (!touch(boxes.get(a), boxes.get(b))) continue;
      pairs.push([a, b]);
      const [ra, rb] = [root(a), root(b)];
      if (ra !== rb) islandOf.set(rb, ra);
    }
  }
  const islands = new Map();
  for (const id of members) {
    if (!islands.has(root(id))) islands.set(root(id), { members: [], boxes: [], joints: [] });
    const island = islands.get(root(id));
    island.members.push(id);
    island.boxes.push(boxes.get(id));
  }
  for (const [a, b] of pairs) islands.get(root(a)).joints.push(joint(boxes.get(a), boxes.get(b)));
  return [...islands.values()];
}

function touch(a, b) {
  return a.x <= b.x + b.width + TOUCHING && b.x <= a.x + a.width + TOUCHING && a.y <= b.y + b.height + TOUCHING && b.y <= a.y + a.height + TOUCHING;
}

/**
 * Where two touching boxes meet: their overlap, stretched across the seam
 * into both boxes by as far as their corners are rounded (`reach`), so the
 * rounded corners at the seam are filled in.
 */
function joint(a, b, reach = AREA_PADDING) {
  const left = Math.max(a.x, b.x);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const top = Math.max(a.y, b.y);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  // Side by side (a narrow overlap across x): stretch sideways; one above the other: stretch up and down.
  if (right - left < bottom - top) {
    const from = Math.max(left - reach, Math.min(a.x, b.x));
    const to = Math.min(right + reach, Math.max(a.x + a.width, b.x + b.width));
    return { x: from, y: top, width: to - from, height: bottom - top };
  }
  const from = Math.max(top - reach, Math.min(a.y, b.y));
  const to = Math.min(bottom + reach, Math.max(a.y + a.height, b.y + b.height));
  return { x: left, y: from, width: right - left, height: to - from };
}

function labelAnchor(boxes) {
  if (boxes.length === 0) return null;
  const top = boxes.reduce((best, box) => (box.y < best.y || (box.y === best.y && box.x < best.x) ? box : best));
  return { x: top.x, y: top.y };
}
