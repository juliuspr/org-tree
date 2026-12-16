// Positions every Node from the Line tree using d3-hierarchy.
// Loose Nodes (no Line) are extra roots, laid out side by side.
// Nodes of the kinds outside the tree (OUTSIDE_TREE_KINDS) are not in it:
// Stakeholders sit in their own band above it, Programmes in their own band
// below it, and below that Courses, then Course parts, each in a row of their
// own. A Programme group is a frame around its Programmes. A Programme's
// Variants are small circles in the lower part of its box, which grows to hold them.
import { hierarchy, tree } from 'd3-hierarchy';
import { ROWS_BELOW_PROGRAMMES, buildLineTree, isOutsideTree } from '../model/index.js';

export const NODE_WIDTH = 168;
export const NODE_HEIGHT = 60;
export const GAP_X = 28; // between neighbours in a row or band
const GAP_Y = 64;

const BAND_GAP = 56; // between a band and the tree
const BAND_PADDING = 16;

/** A Programme group's frame: padding around its Programmes, and a title strip above them. */
export const FRAME_PADDING = 12;
export const FRAME_TITLE = 22;

/** A Variant's circle: its diameter, the distance between neighbours' centres, and how many fit in a row. */
export const VARIANT_SIZE = 18;
const VARIANT_STEP = 20;
const VARIANTS_PER_ROW = 7;
const VARIANT_PADDING = 4; // above and below the circles, in the lower part of a Programme

/** How much taller a Programme with `count` Variants is than a Node: room for the rows of circles. */
export function variantsHeight(count) {
  return count === 0 ? 0 : Math.ceil(count / VARIANTS_PER_ROW) * VARIANT_STEP + 2 * VARIANT_PADDING;
}

/**
 * The size of what is drawn for the Node `id` in `layout`: a Programme
 * group's frame, a Variant's circle, a Programme made taller by its Variants,
 * otherwise a Node box.
 */
export function boxSize(layout, id) {
  const frame = layout.frames?.get(id);
  if (frame) return { width: frame.width, height: frame.height };
  return layout.sizes?.get(id) ?? { width: NODE_WIDTH, height: NODE_HEIGHT };
}

/**
 * Where the Node `id` is pinned so that it is drawn where it is in `layout`:
 * its centre, except for a Programme made taller by its Variants, which is
 * pinned at the centre of its Node-sized header and grows downwards from it.
 * Dragging and arranging pin Nodes from here.
 */
export function pinPoint(layout, id) {
  const { x, y } = layout.positions.get(id);
  const kind = layout.sizes?.get(id) && layout.kinds?.get(id);
  return kind === 'programme' ? { x, y: y - (layout.sizes.get(id).height - NODE_HEIGHT) / 2 } : { x, y };
}

/** Every Node's pinPoint in `layout`: a Map like `layout.positions`, for pinning Nodes where they are drawn. */
export function pinPoints(layout) {
  return new Map([...layout.positions.keys()].map((id) => [id, pinPoint(layout, id)]));
}

/**
 * Lay out a Scenario. Returns
 *   { positions: Map<nodeId, { x, y }>, links: [{ from, to }], band, programmeBand, rows, frames, sizes }
 * where x, y is the centre of the Node and each link is a Line
 * (from the lower Node to the Node above it). `band` is the Stakeholder
 * band's box { x, y, width, height } and `programmeBand` the Programme
 * band's; each is null when it has no Nodes. `rows` lists the rows below the
 * Programme band that have Nodes, top to bottom, as [{ kind, band }]:
 * unpinned Courses, then unpinned Course parts, each in file order. `frames`
 * is a Map<groupId, { x, y, width, height }> with each Programme group's
 * frame; a group's position is its frame's centre. `sizes` is a
 * Map<nodeId, { width, height }> for the Nodes not drawn as a plain Node box:
 * Programmes with Variants, and Variants (see boxSize); `kinds` each Node's kind.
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
  const sizes = programmeSizes(nodes);
  const taller = (node) => (sizes.get(node.id)?.height ?? NODE_HEIGHT) - NODE_HEIGHT;
  const programmeBand = layoutBand(inBand, positions, treeBottom + NODE_HEIGHT + BAND_GAP + 2 * BAND_PADDING + titles, {
    gapBetween: (a, b) => (groupOf(a) !== groupOf(b) ? 2 * FRAME_PADDING : 0),
    extraTop: titles,
    extraBottom: Math.max(0, ...inBand.map(taller)),
  });
  // A taller Programme keeps its top in line with the others and grows downwards.
  for (const node of inBand) {
    if (taller(node)) positions.get(node.id).y += taller(node) / 2;
  }
  // An empty group's frame is centred on its position; raise it by half a
  // title strip so it lines up with the frames around Programmes and fits the band.
  for (const node of inBand) {
    if (node.kind === 'programme_group') positions.get(node.id).y -= FRAME_TITLE / 2;
  }
  const rows = [];
  let above = programmeBand;
  for (const kind of ROWS_BELOW_PROGRAMMES) {
    const y = above ? above.y + above.height + BAND_GAP + BAND_PADDING + NODE_HEIGHT / 2 : treeBottom + NODE_HEIGHT + BAND_GAP + 2 * BAND_PADDING;
    const row = layoutBand(banded(kind), positions, y);
    if (row) rows.push({ kind, band: row });
    above = row ?? above;
  }
  // A Variant always sits in its Programme; a taller pinned Programme grows downwards from its pin.
  const pinned = nodes.filter((n) => n.kind !== 'variant' && n.position);
  applyPins(pinned, positions);
  for (const node of pinned) {
    if (taller(node)) positions.get(node.id).y += taller(node) / 2;
  }
  layoutVariants(nodes, positions, sizes);
  const frames = layoutFrames(nodes, positions, sizes);
  const kinds = new Map(nodes.map((n) => [n.id, n.kind]));
  return { positions, links, band, programmeBand, rows, frames, sizes, kinds };
}

/** The size of each Programme that has Variants: a Node box, taller by the rows of its Variants. */
function programmeSizes(nodes) {
  const counts = new Map();
  for (const n of nodes) if (n.kind === 'variant') counts.set(n.programme, (counts.get(n.programme) ?? 0) + 1);
  const sizes = new Map();
  for (const n of nodes) {
    if (n.kind === 'programme' && counts.has(n.id)) sizes.set(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT + variantsHeight(counts.get(n.id)) });
  }
  return sizes;
}

/**
 * Each Variant as a circle in the lower part of its Programme, below the
 * Programme's Node-sized header: in file order, left to right, each row
 * centred, a new row after VARIANTS_PER_ROW. A Variant's own position is
 * ignored, and one whose Programme is missing is not placed.
 */
function layoutVariants(nodes, positions, sizes) {
  const placed = new Map(); // Programme id → how many of its Variants are placed
  for (const variant of nodes.filter((n) => n.kind === 'variant')) {
    const centre = positions.get(variant.programme);
    const size = sizes.get(variant.programme);
    if (!centre || !size) continue;
    const count = nodes.filter((n) => n.kind === 'variant' && n.programme === variant.programme).length;
    const i = placed.get(variant.programme) ?? 0;
    placed.set(variant.programme, i + 1);
    const row = Math.floor(i / VARIANTS_PER_ROW);
    const inRow = Math.min(VARIANTS_PER_ROW, count - row * VARIANTS_PER_ROW);
    const top = centre.y - size.height / 2 + NODE_HEIGHT + VARIANT_PADDING;
    positions.set(variant.id, {
      x: centre.x + (i % VARIANTS_PER_ROW - (inRow - 1) / 2) * VARIANT_STEP,
      y: top + (row + 0.5) * VARIANT_STEP,
    });
    sizes.set(variant.id, { width: VARIANT_SIZE, height: VARIANT_SIZE });
  }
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
function layoutFrames(nodes, positions, sizes) {
  const frames = new Map();
  for (const group of nodes.filter((n) => n.kind === 'programme_group')) {
    const members = nodes
      .filter((n) => n.kind === 'programme' && n.group === group.id && positions.has(n.id))
      .map((n) => ({ ...positions.get(n.id), height: sizes.get(n.id)?.height ?? NODE_HEIGHT }));
    const width = (xs) => Math.max(...xs) - Math.min(...xs) + NODE_WIDTH + 2 * FRAME_PADDING;
    const height = (ys) => Math.max(...ys) - Math.min(...ys) + NODE_HEIGHT + 2 * FRAME_PADDING + FRAME_TITLE;
    let frame;
    if (members.length > 0) {
      const top = Math.min(...members.map((p) => p.y - p.height / 2));
      const bottom = Math.max(...members.map((p) => p.y + p.height / 2));
      const xs = members.map((p) => p.x);
      frame = {
        x: Math.min(...xs) - NODE_WIDTH / 2 - FRAME_PADDING,
        y: top - FRAME_PADDING - FRAME_TITLE,
        width: width(xs),
        height: bottom - top + 2 * FRAME_PADDING + FRAME_TITLE,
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
 * adds space between two neighbours; `extraTop` and `extraBottom` make room
 * above and below the row. Returns the band's box.
 */
function layoutBand(nodes, positions, y, { gapBetween = () => 0, extraTop = 0, extraBottom = 0 } = {}) {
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
  return { x: left - NODE_WIDTH / 2 - BAND_PADDING, y: y - height / 2 - extraTop, width, height: height + extraTop + extraBottom };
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
