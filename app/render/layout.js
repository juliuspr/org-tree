// Positions every Node from the Line tree using d3-hierarchy.
// Loose Nodes (no Line) are extra roots, laid out side by side.
// Nodes of the kinds outside the tree (OUTSIDE_TREE_KINDS) are not in it:
// Stakeholders sit in their own band above it, Programmes in their own band
// below it, and below that Variants, then Courses, then Course parts, each in
// a row of their own. A Programme group is a frame around its Programmes.
import { hierarchy, tree } from 'd3-hierarchy';
import { buildLineTree, isOutsideTree } from '../model/index.js';

export const NODE_WIDTH = 168;
export const NODE_HEIGHT = 60;
const GAP_X = 28;
const GAP_Y = 64;

const BAND_GAP = 56; // between a band and the tree
const BAND_PADDING = 16;

/** A Programme group's frame: padding around its Programmes, and a title strip above them. */
export const FRAME_PADDING = 12;
export const FRAME_TITLE = 22;

/** The size of what is drawn for the Node `id` in `layout`: a Programme group's frame, otherwise a Node box. */
export function boxSize(layout, id) {
  const frame = layout.frames?.get(id);
  return frame ? { width: frame.width, height: frame.height } : { width: NODE_WIDTH, height: NODE_HEIGHT };
}

/**
 * Lay out a Scenario. Returns
 *   { positions: Map<nodeId, { x, y }>, links: [{ from, to }], band, programmeBand, rows, frames }
 * where x, y is the centre of the Node and each link is a Line
 * (from the lower Node to the Node above it). `band` is the Stakeholder
 * band's box { x, y, width, height } and `programmeBand` the Programme
 * band's; each is null when it has no Nodes. `rows` lists the rows below the
 * Programme band that have Nodes, top to bottom, as [{ kind, band }]: unpinned
 * Variants ordered by their Programme, then unpinned Courses, then unpinned
 * Course parts, each in file order. `frames` is a
 * Map<groupId, { x, y, width, height }> with each Programme group's frame;
 * a group's position is its frame's centre.
 */
export function layoutScenario(scenario) {
  const nodes = scenario.nodes ?? [];
  const inTree = nodes.filter((n) => !isOutsideTree(n.kind));
  const positions = new Map();
  const links = [];
  layoutTree({ ...scenario, nodes: inTree }, positions, links);
  // A pinned Node has left its band, so a band only holds the others.
  const banded = (kind) => nodes.filter((n) => n.kind === kind && !n.position);
  const treeBottom = Math.max(0, ...[...positions.values()].map((p) => p.y));
  const band = layoutBand(banded('stakeholder'), positions, -(NODE_HEIGHT + BAND_GAP + 2 * BAND_PADDING));
  const inBand = programmeBandNodes(nodes);
  // Room for the title strips of the frames in the band.
  const titles = inBand.some((n) => n.group || n.kind === 'programme_group') ? FRAME_TITLE + FRAME_PADDING : 0;
  const programmeBand = layoutBand(inBand, positions, treeBottom + NODE_HEIGHT + BAND_GAP + 2 * BAND_PADDING + titles, {
    gapBetween: (a, b) => (groupOf(a) !== groupOf(b) ? 2 * FRAME_PADDING : 0),
    extraTop: titles,
  });
  // An empty group's frame is centred on its position; raise it by half a
  // title strip so it lines up with the frames around Programmes and fits the band.
  for (const node of inBand) {
    if (node.kind === 'programme_group') positions.get(node.id).y -= FRAME_TITLE / 2;
  }
  const rows = [];
  let above = programmeBand;
  for (const kind of ROWS_BELOW) {
    const y = above ? above.y + above.height + BAND_GAP + BAND_PADDING + NODE_HEIGHT / 2 : treeBottom + NODE_HEIGHT + BAND_GAP + 2 * BAND_PADDING;
    const inRow = kind === 'variant' ? byProgramme(banded(kind), nodes, positions) : banded(kind);
    const row = layoutBand(inRow, positions, y);
    if (row) rows.push({ kind, band: row });
    above = row ?? above;
  }
  applyPins(nodes, positions);
  const frames = layoutFrames(nodes, positions);
  return { positions, links, band, programmeBand, rows, frames };
}

/** The kinds that get a row of their own below the Programme band, top to bottom. */
const ROWS_BELOW = ['variant', 'course', 'course_part'];

/**
 * `variants` ordered by where their Programme is drawn, left to right (its
 * pinned position or its place in the Programme band), so each Programme's
 * Variants sit together; file order among one Programme's. A Variant whose
 * Programme is missing goes last.
 */
function byProgramme(variants, nodes, positions) {
  const programmes = new Map(nodes.filter((n) => n.kind === 'programme').map((n) => [n.id, n]));
  const x = (variant) => {
    const programme = programmes.get(variant.programme);
    return programme?.position?.x ?? positions.get(programme?.id)?.x ?? Infinity;
  };
  return variants.toSorted((a, b) => x(a) - x(b) || 0);
}

/** The group a Node of the Programme band belongs to: a Programme's group, or a group itself. */
function groupOf(node) {
  return node.kind === 'programme_group' ? node.id : (node.group ?? null);
}

/**
 * The unpinned Programmes, and the unpinned Programme groups that have no
 * Programmes, in file order, except that a group's unpinned Programmes sit
 * together where its first one is, so its frame doesn't span other Programmes.
 */
function programmeBandNodes(nodes) {
  const grouped = new Set(nodes.filter((n) => n.kind === 'programme' && n.group).map((n) => n.group));
  const unpinned = nodes.filter(
    (n) => !n.position && (n.kind === 'programme' || (n.kind === 'programme_group' && !grouped.has(n.id))),
  );
  const result = [];
  const placed = new Set();
  for (const node of unpinned) {
    if (placed.has(node)) continue;
    const together = node.group ? unpinned.filter((n) => n.group === node.group) : [node];
    for (const n of together) placed.add(n);
    result.push(...together);
  }
  return result;
}

/**
 * Each Programme group's frame: around its Programmes, with padding and a
 * title strip; a group without Programmes gets a small empty frame at its own
 * position. Sets each group's position to its frame's centre.
 */
function layoutFrames(nodes, positions) {
  const frames = new Map();
  for (const group of nodes.filter((n) => n.kind === 'programme_group')) {
    const members = nodes.filter((n) => n.kind === 'programme' && n.group === group.id).map((n) => positions.get(n.id)).filter(Boolean);
    const width = (xs) => Math.max(...xs) - Math.min(...xs) + NODE_WIDTH + 2 * FRAME_PADDING;
    const height = (ys) => Math.max(...ys) - Math.min(...ys) + NODE_HEIGHT + 2 * FRAME_PADDING + FRAME_TITLE;
    let frame;
    if (members.length > 0) {
      const xs = members.map((p) => p.x);
      const ys = members.map((p) => p.y);
      frame = {
        x: Math.min(...xs) - NODE_WIDTH / 2 - FRAME_PADDING,
        y: Math.min(...ys) - NODE_HEIGHT / 2 - FRAME_PADDING - FRAME_TITLE,
        width: width(xs),
        height: height(ys),
      };
    } else {
      // Empty: one Node's size, centred on the group's own position.
      const { x, y } = positions.get(group.id) ?? { x: 0, y: 0 };
      frame = { x: x - width([x]) / 2, y: y - height([y]) / 2, width: width([x]), height: height([y]) };
    }
    frames.set(group.id, frame);
    positions.set(group.id, { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 });
  }
  return frames;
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

/**
 * `nodes` in one row at height `y`, centred over the tree. `gapBetween(a, b)`
 * adds space between two neighbours; `extraTop` makes room above the row.
 * Returns the band's box.
 */
function layoutBand(nodes, positions, y, { gapBetween = () => 0, extraTop = 0 } = {}) {
  if (nodes.length === 0) return null;
  const xs = [...positions.values()].map((p) => p.x);
  const centre = xs.length === 0 ? 0 : (Math.min(...xs) + Math.max(...xs)) / 2;
  const step = NODE_WIDTH + GAP_X;
  const offsets = [0];
  for (let i = 1; i < nodes.length; i++) offsets.push(offsets[i - 1] + step + gapBetween(nodes[i - 1], nodes[i]));
  const left = centre - offsets.at(-1) / 2;
  nodes.forEach((node, i) => positions.set(node.id, { x: left + offsets[i], y }));

  const width = offsets.at(-1) + NODE_WIDTH + 2 * BAND_PADDING;
  const height = NODE_HEIGHT + 2 * BAND_PADDING;
  return { x: left - NODE_WIDTH / 2 - BAND_PADDING, y: y - height / 2 - extraTop, width, height: height + extraTop };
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
