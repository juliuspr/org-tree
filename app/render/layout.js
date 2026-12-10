// Positions every Node from the Line tree using d3-hierarchy.
// Loose Nodes (no Line) are extra roots, laid out side by side.
import { hierarchy, tree } from 'd3-hierarchy';
import { buildLineTree } from '../model/index.js';

export const NODE_WIDTH = 168;
export const NODE_HEIGHT = 60;
const GAP_X = 28;
const GAP_Y = 64;

/**
 * Lay out a Scenario. Returns
 *   { positions: Map<nodeId, { x, y }>, links: [{ from, to }] }
 * where x, y is the centre of the Node and each link is a Line
 * (from the lower Node to the Node above it).
 */
export function layoutScenario(scenario) {
  const { roots } = buildLineTree(scenario);
  const positions = new Map();
  const links = [];
  if (roots.length === 0) return { positions, links };

  // A hidden super-root lets d3 place all roots as one forest.
  const forest = hierarchy({ children: roots }, (entry) => entry.children);
  tree()
    .nodeSize([NODE_WIDTH + GAP_X, NODE_HEIGHT + GAP_Y])
    .separation((a, b) => (a.parent === b.parent ? 1 : 1.25))(forest);

  for (const placed of forest.descendants()) {
    if (placed.depth === 0) continue;
    const { node } = placed.data;
    positions.set(node.id, { x: placed.x, y: (placed.depth - 1) * (NODE_HEIGHT + GAP_Y) });
    if (placed.depth > 1) links.push({ from: node.id, to: placed.parent.data.node.id });
  }
  applyPins(scenario, positions);
  return { positions, links };
}

/** Pinned Nodes are drawn at their stored position instead of the automatic one. */
function applyPins(scenario, positions) {
  for (const { id, position } of scenario.nodes) {
    if (position && positions.has(id)) positions.set(id, { x: position.x, y: position.y });
  }
}
