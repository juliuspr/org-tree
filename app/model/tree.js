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
