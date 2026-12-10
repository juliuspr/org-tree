// Pinned positions: a Node dragged on the canvas keeps its position.
// These work on the parsed Nodes file ({ bodyTypes, nodes }), the file a
// pin or unpin rewrites, and never mutate their input.

/** Pin Node `id` at { x, y } (rounded to whole units for tidy diffs). */
export function pinNode(nodesFile, id, { x, y }) {
  const position = { x: Math.round(x), y: Math.round(y) };
  return mapNode(nodesFile, id, (node) => ({ ...node, position }));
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
