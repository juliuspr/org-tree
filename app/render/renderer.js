// Draws a Scenario as SVG. Knows nothing about editing: it takes a Scenario
// and view state and fills an SVG group, so it could be swapped for a
// heavier diagram library later without touching data or model.
import { s } from '../dom.js';
import { t } from '../strings.js';
import { layoutScenario, NODE_HEIGHT, NODE_WIDTH } from './layout.js';

const W = NODE_WIDTH;
const H = NODE_HEIGHT;

/**
 * Draw `scenario` into the SVG group `layer`, replacing its contents.
 * `view` is reserved for view state (selection, toggles) in later tickets.
 * Returns the layout used, so callers can find Node positions.
 */
export function renderScenario(layer, scenario, view = {}) {
  const layout = layoutScenario(scenario);
  const byId = new Map(scenario.nodes.map((n) => [n.id, n]));

  const lines = s('g', { class: 'lines' });
  for (const { from, to } of layout.links) {
    lines.append(s('path', { class: 'rel rel-line', d: elbow(layout.positions.get(from), layout.positions.get(to)) }));
  }

  const nodes = s('g', { class: 'nodes' });
  for (const [id, { x, y }] of layout.positions) {
    nodes.append(drawNode(byId.get(id), x, y));
  }

  layer.replaceChildren(lines, nodes);
  return layout;
}

/** A Line from the top of the lower Node to the bottom of the Node above it. */
function elbow(child, parent) {
  const top = child.y - H / 2;
  const bottom = parent.y + H / 2;
  const mid = (top + bottom) / 2;
  return `M${child.x},${top} V${mid} H${parent.x} V${bottom}`;
}

function drawNode(node, x, y) {
  const kindLabel = t(`kind.${node.kind}`);
  const tag = node.kind === 'body' && node.bodyType;
  return s(
    'g',
    {
      class: `node node-${node.kind}${node.position ? ' pinned' : ''}`,
      transform: `translate(${x},${y})`,
      'data-id': node.id,
    },
    s('title', {}, tag ? `${kindLabel} (${node.bodyType}): ${node.name}` : `${kindLabel}: ${node.name}`),
    SHAPES[node.kind]?.() ?? SHAPES.role(),
    s('text', { class: 'node-name', y: tag ? 6 : 0, 'dominant-baseline': 'middle' }, truncate(node.name, 22)),
    s('text', { class: 'node-kind', y: H / 2 - 9, 'dominant-baseline': 'middle' }, kindLabel),
    tag && bodyTypeTag(node.bodyType),
    node.position && pinMarker(),
  );
}

/** Marks a pinned Node (one with a stored position) at its top-right corner. */
function pinMarker() {
  return s(
    'g',
    { class: 'pin-marker edit-only', transform: `translate(${W / 2 - 4},${-H / 2 + 4})` },
    s('title', {}, t('pin.marker')),
    s('circle', { r: 8 }),
    s('circle', { class: 'pin-head', r: 3 }),
  );
}

// One distinct shape per Node kind, centred on 0,0.
const SHAPES = {
  role: () => s('rect', { class: 'shape', x: -W / 2, y: -H / 2, width: W, height: H, rx: 8 }),
  unit: () =>
    s(
      'g',
      {},
      s('rect', { class: 'shape', x: -W / 2, y: -H / 2, width: W, height: H }),
      s('rect', { class: 'shape-inner', x: -W / 2 + 4, y: -H / 2 + 4, width: W - 8, height: H - 8 }),
    ),
  body: () => s('rect', { class: 'shape', x: -W / 2, y: -H / 2, width: W, height: H, rx: H / 2 }),
  stakeholder: () => {
    const cut = 14;
    const [l, r, top, bottom] = [-W / 2, W / 2, -H / 2, H / 2];
    const points = [
      [l + cut, top], [r - cut, top], [r, 0], [r - cut, bottom], [l + cut, bottom], [l, 0],
    ];
    return s('polygon', { class: 'shape', points: points.map((p) => p.join(',')).join(' ') });
  },
};

function bodyTypeTag(bodyType) {
  const label = truncate(bodyType, 16);
  const width = label.length * 6.4 + 14;
  return s(
    'g',
    { class: 'body-type', transform: `translate(0,${-H / 2 + 12})` },
    s('rect', { x: -width / 2, y: -8, width, height: 16, rx: 8 }),
    s('text', { 'dominant-baseline': 'middle' }, label),
  );
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
