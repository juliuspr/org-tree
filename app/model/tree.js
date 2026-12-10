// The Line tree: each Node points via its Line to the Node above it.

/**
 * Map each Node id to the id of the Node its Line points at.
 * If a Node has several Lines (invalid), the first one counts.
 */
export function lineParents({ relationships = [] }) {
  const parents = new Map();
  for (const r of relationships) {
    if (r.type === 'line' && !parents.has(r.from)) parents.set(r.from, r.to);
  }
  return parents;
}

/**
 * Build the Line tree. Returns { roots }, where each tree entry is
 * { node, children } and children keep the order of `nodes`.
 * A Node without a Line (or whose Line points at a missing Node) is a root.
 * Nodes caught in a Line cycle cannot be placed and are left out; validation
 * reports them.
 */
export function buildLineTree(scenario) {
  const nodes = scenario.nodes ?? [];
  const parents = lineParents(scenario);
  const entries = new Map(nodes.map((node) => [node.id, { node, children: [] }]));
  const roots = [];

  for (const node of nodes) {
    const parent = entries.get(parents.get(node.id));
    if (parent) parent.children.push(entries.get(node.id));
    else roots.push(entries.get(node.id));
  }
  return { roots };
}

/**
 * Find cycles in the Lines. Returns a list of cycles, each a list of Node ids
 * in Line order, starting from the cycle's Node that comes first in `nodes`.
 */
export function findLineCycles(scenario) {
  const parents = lineParents(scenario);
  const done = new Set();
  const cycles = [];

  for (const { id } of scenario.nodes ?? []) {
    const walk = [];
    const onWalk = new Set();
    let current = id;
    while (current !== undefined && !done.has(current) && !onWalk.has(current)) {
      walk.push(current);
      onWalk.add(current);
      current = parents.get(current);
    }
    if (current !== undefined && onWalk.has(current)) {
      cycles.push(walk.slice(walk.indexOf(current)));
    }
    for (const visited of walk) done.add(visited);
  }
  return cycles;
}
