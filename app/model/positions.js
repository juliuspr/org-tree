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
