// Pinned positions: a Node dragged on the canvas keeps its position.
// These take a Scenario (or the parsed Nodes file: anything with `nodes`),
// return the changed copy, and never mutate their input.
import { programmesOf } from './programme-groups.js';

/** Pin Node `id` at { x, y } (rounded to whole units for tidy diffs). */
export function pinNode(nodesFile, id, { x, y }) {
  const position = { x: Math.round(x), y: Math.round(y) };
  return mapNode(nodesFile, id, (node) => ({ ...node, position }));
}

/** Pin several Nodes at once: `positions` is { [id]: { x, y } }, e.g. a moved selection. */
export function pinNodes(nodesFile, positions) {
  return {
    ...nodesFile,
    nodes: (nodesFile?.nodes ?? []).map((node) =>
      Object.hasOwn(positions, node.id) ? pinNode({ nodes: [node] }, node.id, positions[node.id]).nodes[0] : node,
    ),
  };
}

/**
 * Move the Nodes `ids` by `offset` { x, y } and pin them there, e.g. a
 * dragged selection. `from` is { [id]: { x, y } }, where each Node is drawn
 * now (the layout's positions). A Programme group brings its Programmes along.
 */
export function moveNodes(nodesFile, ids, offset, from) {
  const moved = new Set(ids.flatMap((id) => [id, ...programmesOf(nodesFile, id).map((n) => n.id)]));
  const positions = Object.fromEntries(
    [...moved].filter((id) => from[id]).map((id) => [id, { x: from[id].x + offset.x, y: from[id].y + offset.y }]),
  );
  return pinNodes(nodesFile, positions);
}

/**
 * Tidy the Nodes `ids` and pin them where they land. `arrangement` is
 * 'top' or 'left' (line up their top or left edges with the highest or
 * leftmost), or 'spaceX' or 'spaceY' (keep the outermost two and make the gaps
 * between edges equal across or down). `drawn` is { [id]: { x, y, width, height, pin? } },
 * each Node's centre and size as drawn now, and where it is pinned to be drawn there if not at its centre. A Programme group brings its
 * Programmes along; a Programme whose group is also among `ids` is left to it.
 * Aligning needs two Nodes and spacing three: with fewer, nothing changes.
 */
export function arrangeNodes(nodesFile, ids, arrangement, drawn) {
  const groupOf = new Map((nodesFile?.nodes ?? []).map((n) => [n.id, n.group]));
  const boxes = ids.filter((id) => drawn[id] && !ids.includes(groupOf.get(id))).map((id) => ({ id, ...drawn[id] }));
  const offsets = ARRANGEMENTS[arrangement](boxes);
  if (!offsets) return nodesFile;
  const from = Object.fromEntries(Object.entries(drawn).map(([id, { x, y, pin }]) => [id, pin ?? { x, y }]));
  return Object.entries(offsets).reduce((file, [id, offset]) => moveNodes(file, [id], offset, from), nodesFile);
}

// Each takes the boxes to arrange and returns { [id]: offset }, or null when there are too few.
const ARRANGEMENTS = {
  top: (boxes) => align(boxes, 'y', 'height'),
  left: (boxes) => align(boxes, 'x', 'width'),
  spaceX: (boxes) => spaceEvenly(boxes, 'x', 'width'),
  spaceY: (boxes) => spaceEvenly(boxes, 'y', 'height'),
};

function align(boxes, axis, size) {
  if (boxes.length < 2) return null;
  const edge = Math.min(...boxes.map((b) => b[axis] - b[size] / 2));
  return Object.fromEntries(boxes.map((b) => [b.id, along(axis, edge + b[size] / 2 - b[axis])]));
}

function spaceEvenly(boxes, axis, size) {
  if (boxes.length < 3) return null;
  const sorted = [...boxes].sort((a, b) => a[axis] - b[axis]);
  const first = sorted[0];
  const last = sorted.at(-1);
  const span = last[axis] + last[size] / 2 - (first[axis] - first[size] / 2);
  const gap = (span - sorted.reduce((sum, b) => sum + b[size], 0)) / (sorted.length - 1);
  let edge = first[axis] - first[size] / 2;
  return Object.fromEntries(
    sorted.map((b) => {
      const offset = along(axis, edge + b[size] / 2 - b[axis]);
      edge += b[size] + gap;
      return [b.id, offset];
    }),
  );
}

const along = (axis, distance) => (axis === 'x' ? { x: distance, y: 0 } : { x: 0, y: distance });

/** Unpin Node `id`: drop its position so the automatic layout places it. */
export function unpinNode(nodesFile, id) {
  return mapNode(nodesFile, id, ({ position, ...node }) => node);
}

function mapNode(nodesFile, id, change) {
  return {
    ...nodesFile,
    nodes: (nodesFile?.nodes ?? []).map((node) => (node.id === id ? change(node) : node)),
  };
}
