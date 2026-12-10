// Positions every Node from the Line tree using d3-hierarchy.
// Loose Nodes (no Line) are extra roots, laid out side by side.
// Stakeholders and Programmes are outside the tree: Stakeholders sit in
// their own band above it, Programmes in their own band below it.
import { hierarchy, tree } from 'd3-hierarchy';
import { buildLineTree } from '../model/index.js';

export const NODE_WIDTH = 168;
export const NODE_HEIGHT = 60;
const GAP_X = 28;
const GAP_Y = 64;

const BAND_GAP = 56; // between a band and the tree
const BAND_PADDING = 16;
const OUTSIDE_TREE = ['stakeholder', 'programme'];

/**
 * Lay out a Scenario. Returns
 *   { positions: Map<nodeId, { x, y }>, links: [{ from, to }], band, programmeBand }
 * where x, y is the centre of the Node and each link is a Line
 * (from the lower Node to the Node above it). `band` is the Stakeholder
 * band's box { x, y, width, height } and `programmeBand` the Programme
 * band's; each is null when it has no Nodes.
 */
export function layoutScenario(scenario) {
  const nodes = scenario.nodes ?? [];
  const inTree = nodes.filter((n) => !OUTSIDE_TREE.includes(n.kind));
  const positions = new Map();
  const links = [];
  layoutTree({ ...scenario, nodes: inTree }, positions, links);
  // A pinned Node has left its band, so a band only holds the others.
  const banded = (kind) => nodes.filter((n) => n.kind === kind && !n.position);
  const treeBottom = Math.max(0, ...[...positions.values()].map((p) => p.y));
  const band = layoutBand(banded('stakeholder'), positions, -(NODE_HEIGHT + BAND_GAP + 2 * BAND_PADDING));
  const programmeBand = layoutBand(banded('programme'), positions, treeBottom + NODE_HEIGHT + BAND_GAP + 2 * BAND_PADDING);
  applyPins(nodes, positions);
  return { positions, links, band, programmeBand };
}

function layoutTree(scenario, positions, links) {
  const { roots } = buildLineTree(scenario);
  if (roots.length === 0) return;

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
}

/** `nodes` in one row at height `y`, centred over the tree. Returns the band's box. */
function layoutBand(nodes, positions, y) {
  if (nodes.length === 0) return null;
  const xs = [...positions.values()].map((p) => p.x);
  const centre = xs.length === 0 ? 0 : (Math.min(...xs) + Math.max(...xs)) / 2;
  const step = NODE_WIDTH + GAP_X;
  const left = centre - ((nodes.length - 1) * step) / 2;
  nodes.forEach((node, i) => positions.set(node.id, { x: left + i * step, y }));

  const width = nodes.length * step - GAP_X + 2 * BAND_PADDING;
  const height = NODE_HEIGHT + 2 * BAND_PADDING;
  return { x: left - NODE_WIDTH / 2 - BAND_PADDING, y: y - height / 2, width, height };
}

/** Pinned Nodes are drawn at their stored position instead of the automatic one. */
function applyPins(nodes, positions) {
  for (const { id, position } of nodes) {
    if (position) positions.set(id, { x: position.x, y: position.y });
  }
}

/**
 * A spot for a new Node at or near `point`: stepped down and to the right
 * until it no longer sits on a Node of `scenario`, so Nodes added one after
 * another don't stack exactly on top of each other.
 */
export function freeSpotNear(scenario, point) {
  const taken = [...layoutScenario(scenario).positions.values()];
  const step = 24;
  let spot = point;
  for (let i = 0; i < 50 && taken.some((p) => Math.abs(p.x - spot.x) < step && Math.abs(p.y - spot.y) < step); i++) {
    spot = { x: spot.x + step, y: spot.y + step };
  }
  return spot;
}
